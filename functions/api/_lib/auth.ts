import { errorResponse, jsonResponse } from "./http";
import type { Env } from "./types";

/**
 * Firebase ID-token verification — THE identity boundary for every function.
 *
 * Implementation: Google's Identity Toolkit `accounts:lookup` REST endpoint
 * (Workers-compatible, no Admin SDK, no Node crypto). Swapping this to local
 * JWT verification (or any other provider) touches only this file.
 *
 * Fail-closed everywhere: a missing/invalid token is 401; a server
 * misconfiguration (no API key) or verification outage is 5xx — never an
 * accidental allow.
 */

const LOOKUP_URL = "https://identitytoolkit.googleapis.com/v1/accounts:lookup";
const FIRESTORE_ORIGIN = "https://firestore.googleapis.com/v1";
const INVITE_TIMEOUT_MS = 8_000;

export interface RequestIdentity {
  uid: string;
  /** The account's email address, used for the invitation allowlist check. */
  email: string | null;
  /**
   * Firebase's own verification flag. Supabase never issued a session to an
   * unconfirmed account, so the Firebase path must refuse the equivalent
   * request explicitly — otherwise an unverified sign-up could consume the
   * authenticated (paid, rate-limited) API surface while the UI treats it as
   * signed out.
   */
  emailVerified: boolean;
  /**
   * The caller's raw Firebase ID token. Used ONLY to call Google APIs on the
   * caller's behalf (Firestore REST), so security rules evaluate as that user.
   * Never log it, never return it, never persist it.
   */
  token: string;
}

/** Small per-isolate cache: tokens live 1 h; caching the lookup for 60 s cuts
 * the Google round-trip on bursty polling without widening the revocation
 * window beyond a minute.
 *
 * Why 60 s and not 5 min: a cached entry is trusted without asking Google, so
 * signing out, changing a password, disabling an account, or an admin
 * revocation is NOT observable until the entry expires. The cache therefore
 * extends how long a stolen token keeps working, and that extension is the
 * security cost of the optimisation — keep it small. */
const lookupCache = new Map<string, { uid: string; email: string | null; emailVerified: boolean; expiresAt: number }>();
const LOOKUP_CACHE_TTL_MS = 60 * 1000;
const LOOKUP_CACHE_MAX = 1000;

const cacheGet = (token: string): { uid: string; email: string | null; emailVerified: boolean } | null => {
  const hit = lookupCache.get(token);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    lookupCache.delete(token);
    return null;
  }
  return { uid: hit.uid, email: hit.email, emailVerified: hit.emailVerified };
};

const cacheSet = (token: string, uid: string, email: string | null, emailVerified: boolean): void => {
  if (lookupCache.size >= LOOKUP_CACHE_MAX) {
    const oldest = lookupCache.keys().next().value;
    if (oldest) lookupCache.delete(oldest);
  }
  lookupCache.set(token, { uid, email, emailVerified, expiresAt: Date.now() + LOOKUP_CACHE_TTL_MS });
};

const extractBearerToken = (request: Request): string | null => {
  const header = request.headers.get("Authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
};

/** Testing seam: overridable fetch for deterministic unit tests. */
let verifyFetch: typeof fetch = fetch;
export const setVerifyFetch = (fn: typeof fetch): void => {
  verifyFetch = fn;
};
export const resetVerifyFetch = (): void => {
  verifyFetch = fetch;
};

export type IdentityResult =
  | { ok: true; identity: RequestIdentity }
  | { ok: false; response: Response };

export const requireIdentity = async (env: Env, request: Request): Promise<IdentityResult> => {
  const token = extractBearerToken(request);
  if (!token) {
    return {
      ok: false,
      response: errorResponse(env, request, 401, "Authentication required"),
    };
  }

  if (!env.FIREBASE_API_KEY) {
    // Fail closed — never fall back to unauthenticated handling.
    return {
      ok: false,
      response: errorResponse(env, request, 503, "Authentication is temporarily unavailable"),
    };
  }

  const cached = cacheGet(token);
  if (cached) return { ok: true, identity: { ...cached, token } };

  try {
    const res = await verifyFetch(`${LOOKUP_URL}?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return {
        ok: false,
        response: errorResponse(env, request, 401, "Authentication required"),
      };
    }

    const body = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = body.users?.[0];
    const uid = user?.localId;
    if (!uid) {
      return {
        ok: false,
        response: errorResponse(env, request, 401, "Authentication required"),
      };
    }

    const identity: RequestIdentity = {
      uid,
      email: typeof user?.email === "string" ? user.email : null,
      emailVerified: user?.emailVerified === true,
      token,
    };
    cacheSet(token, identity.uid, identity.email, identity.emailVerified);
    return { ok: true, identity };
  } catch {
    // Verification upstream unreachable — fail closed, but as an outage.
    return {
      ok: false,
      response: jsonResponse(env, request, { error: "Verification temporarily unavailable" }, 503),
    };
  }
};

/**
 * Invitation allowlist check: the caller's own ID token reads
 * `invites/{lowercased email}` from Firestore, where the rules permit exactly
 * that read. The check runs on every request (not cached) so revoking an
 * invitation takes effect on the next call. Any failure to reach Firestore is
 * an outage, never an allow.
 */
const INVITE_DOC_SEGMENT = /^[a-z0-9._%+-]+@[a-z0-9.-]+$/;

const checkInvitation = async (
  env: Env,
  token: string,
  email: string | null,
): Promise<"active" | "inactive" | "unavailable"> => {
  if (!env.FIREBASE_PROJECT_ID) return "unavailable";
  if (!email) return "inactive";
  const normalized = email.trim().toLowerCase();
  if (!INVITE_DOC_SEGMENT.test(normalized)) return "inactive";
  try {
    const res = await verifyFetch(
      `${FIRESTORE_ORIGIN}/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/invites/${encodeURIComponent(normalized)}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(INVITE_TIMEOUT_MS),
      },
    );
    if (res.status === 404) return "inactive";
    if (!res.ok) return "unavailable";
    const body = (await res.json()) as {
      fields?: { active?: { booleanValue?: boolean }; email?: { stringValue?: string } };
    };
    const active = body.fields?.active?.booleanValue === true;
    const storedEmail = body.fields?.email?.stringValue;
    if (storedEmail && storedEmail.trim().toLowerCase() !== normalized) return "inactive";
    return active ? "active" : "inactive";
  } catch {
    return "unavailable";
  }
};

/**
 * Identity + the app's email-verification and invitation gates.
 *
 * Google sign-in accounts are always verified; email/password accounts are
 * not until the confirmation link is opened. Refusing unverified identities
 * here restores the guarantee Supabase enforced by never issuing a session.
 * Access is then restricted to emails with an active owner-managed invitation
 * document in Firestore — the server-side counterpart of firestore.rules.
 */
export const requireVerifiedIdentity = async (env: Env, request: Request): Promise<IdentityResult> => {
  const result = await requireIdentity(env, request);
  if (!result.ok) return result;
  if (!result.identity.emailVerified) {
    return {
      ok: false,
      response: errorResponse(env, request, 403, "Email verification required"),
    };
  }
  const invite = await checkInvitation(env, result.identity.token, result.identity.email);
  if (invite === "unavailable") {
    return {
      ok: false,
      response: errorResponse(env, request, 503, "Access verification temporarily unavailable"),
    };
  }
  if (invite !== "active") {
    return {
      ok: false,
      response: errorResponse(env, request, 403, "Invitation required", {}, "invitation_required"),
    };
  }
  return result;
};

/** Test seam: clear the per-isolate lookup cache. */
export const clearIdentityCache = (): void => lookupCache.clear();
