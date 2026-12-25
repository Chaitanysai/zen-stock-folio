/**
 * Authorization state.
 *
 * The raw value goes to the provider (Kite's `redirect_params`); KV stores only
 * its SHA-256 hash, so a KV dump cannot be replayed against the callback.
 */

export const STATE_TTL_MS = 10 * 60 * 1000;

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export const createAuthorizationState = (): string =>
  toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

export const hashAuthorizationState = async (state: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(state));
  return toHex(new Uint8Array(digest));
};

/** Constant-time comparison for short opaque values (e.g. provider tokens). */
export const constantTimeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
};

/**
 * Browser binding for the authorization flow.
 *
 * The authenticated start request sets a random nonce in an HttpOnly cookie
 * scoped to the callback path, and the state record stores only its hash. The
 * unauthenticated callback then proves it is running in the same browser that
 * started the flow. Without this, a login URL started by one ZenFolio account
 * could be completed in someone else's browser and attach their broker session
 * to the wrong account.
 *
 * `SameSite=Lax` is required: the callback is a top-level GET navigation from
 * the provider's site, which Lax cookies accompany and Strict cookies do not.
 */
export const BINDING_COOKIE = "__Secure-zf-broker-bind";
const BINDING_COOKIE_PATH = "/api/brokers/callback";

export const bindingSetCookie = (nonce: string, maxAgeSeconds = STATE_TTL_MS / 1000): string =>
  `${BINDING_COOKIE}=${nonce}; Path=${BINDING_COOKIE_PATH}; Max-Age=${Math.floor(maxAgeSeconds)}; Secure; HttpOnly; SameSite=Lax`;

export const bindingClearCookie = (): string =>
  `${BINDING_COOKIE}=; Path=${BINDING_COOKIE_PATH}; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;

export const readBindingCookie = (request: Request): string | null => {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === BINDING_COOKIE) {
      const value = rest.join("=");
      return /^[A-Za-z0-9_-]{20,128}$/.test(value) ? value : null;
    }
  }
  return null;
};
