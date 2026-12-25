import { isBrokerProviderId } from "../../../../src/lib/brokers/registry.ts";
import type { BrokerErrorCode } from "../../../../src/lib/brokers/contracts.ts";
import { asBrokerError, BrokerError, logBrokerFailure } from "../_lib/errors.ts";
import { encryptCredentials, decryptCredentials } from "../_lib/crypto.ts";
import { adapterFor, assertProviderEnabled } from "../_lib/providers/index.ts";
import { requestTokenSchema, stateQuerySchema } from "../_lib/schemas.ts";
import {
  bindingClearCookie,
  constantTimeEqual,
  hashAuthorizationState,
  readBindingCookie,
} from "../_lib/state.ts";
import { canTransition, statusForError, withStatus } from "../_lib/stateMachine.ts";
import {
  getConnectionRecord,
  putConnectionRecord,
  putCredentialEnvelope,
  publicOrigin,
  requireConnectionRecord,
  requireCredentialEnvelope,
  takeAuthorizationState,
} from "../_lib/store.ts";
import { checkRateLimit, RATE_LIMITS } from "../../_lib/ratelimit.ts";
import { paramValue } from "../_lib/access.ts";
import type { Env, PagesHandler } from "../../_lib/types.ts";

/**
 * Records a failed authorization on the connection it belongs to.
 *
 * Only a connection that is still awaiting authorization is transitioned, so a
 * duplicate/late callback can never overwrite a connection that already
 * succeeded. Failure bookkeeping is best effort and must not affect redirect.
 */
const recordAuthorizationFailure = async (
  env: Env,
  uid: string,
  connectionId: string,
  code: BrokerErrorCode,
): Promise<void> => {
  try {
    const record = await getConnectionRecord(env, uid, connectionId);
    if (!record) return;
    if (record.status !== "pending_authorization" && record.status !== "pending_credentials") return;
    const target = statusForError(code);
    if (!canTransition(record.status, target)) return;
    await putConnectionRecord(
      env,
      withStatus(record, target, new Date(), { lastErrorCode: code }),
    );
  } catch {
    // Never let bookkeeping turn a redirect into a 500.
  }
};

const plainResponse = (status: number, body: string): Response =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });

/**
 * GET /api/brokers/callback/:provider — the provider's registered redirect.
 *
 * Unauthenticated by nature (it is a top-level browser navigation from the
 * provider), so the proof is the one-time `state` plus the HttpOnly binding
 * cookie set on the browser that started the flow. A state is accepted only
 * when it:
 *   - exists in KV under this provider (one-time, consumed on read),
 *   - has not expired (10 minutes at most),
 *   - matches the binding cookie presented by this browser, and
 *   - is still the newest flow recorded on its connection.
 *
 * The raw state and the provider's request token appear only in the incoming
 * URL; the response is a redirect to BROKER_PUBLIC_ORIGIN with a safe code and
 * never includes either value. Without a valid configured origin there is no
 * safe redirect target, so the callback answers a plain 503 instead.
 */
export const onRequestGet: PagesHandler = async ({ request, env, params }) => {
  const providerParam = paramValue(params.provider);
  if (!isBrokerProviderId(providerParam)) return plainResponse(404, "Not found");
  const provider = providerParam;

  const origin = publicOrigin(env);
  if (!origin || !env.BROKER_STORE) {
    logBrokerFailure("callback.setup", { code: "setup_required", provider });
    return plainResponse(503, "Broker connections are not configured on this server.");
  }

  const url = new URL(request.url);
  const redirect = (search: Record<string, string>): Response =>
    new Response(null, {
      status: 302,
      headers: {
        Location: `${origin}/?${new URLSearchParams(search).toString()}`,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex",
        // The binding is single-use whatever the outcome.
        "Set-Cookie": bindingClearCookie(),
      },
    });
  const fail = (code: string, connectionId?: string): Response =>
    redirect({
      broker: "error",
      provider,
      code,
      ...(connectionId ? { connection: connectionId } : {}),
    });

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const rl = checkRateLimit(
    `ip:${ip}:brokerCallback`,
    RATE_LIMITS.brokerCallback.limit,
    RATE_LIMITS.brokerCallback.windowMs,
  );
  if (!rl.allowed) return fail("rate_limited");

  const state = url.searchParams.get("state") ?? "";
  if (!stateQuerySchema.safeParse(state).success) return fail("state_invalid");

  // Browser binding is checked BEFORE the state is consumed: a foreign
  // browser holding a leaked login URL must not be able to burn the owner's
  // state, and a missing cookie must not cost the owner their attempt.
  const binding = readBindingCookie(request);
  if (!binding) {
    logBrokerFailure("callback.binding", { code: "state_invalid", provider });
    return fail("state_invalid");
  }

  const stateHash = await hashAuthorizationState(state);
  let stateRecord;
  try {
    stateRecord = await takeAuthorizationState(env, provider, stateHash);
  } catch (error) {
    const failure = asBrokerError(error);
    logBrokerFailure("callback.state", { code: failure.code, provider });
    return fail(failure.code);
  }

  if (
    typeof stateRecord.bindingHash !== "string" ||
    !constantTimeEqual(await hashAuthorizationState(binding), stateRecord.bindingHash)
  ) {
    // A foreign browser: record nothing on the owner's connection.
    logBrokerFailure("callback.binding", { code: "state_invalid", provider });
    return fail("state_invalid");
  }

  const connectionId = stateRecord.connectionId;
  try {
    if (stateRecord.provider !== provider) throw new BrokerError("state_invalid");

    const providerStatus = url.searchParams.get("status");
    if (providerStatus && providerStatus !== "success") {
      throw new BrokerError("provider_error", "Provider reported a failed authorization");
    }
    const providerError = url.searchParams.get("error");
    if (providerError) throw new BrokerError("provider_error", "Provider reported an error");

    assertProviderEnabled(env, provider);
    const adapter = adapterFor(provider);
    if (!adapter.completeAuthorization) throw new BrokerError("unsupported_method");

    // Kite names the value request_token; Upstox OAuth v2 names it code.
    const requestToken =
      url.searchParams.get("request_token") ?? url.searchParams.get("code") ?? "";
    if (!requestTokenSchema.safeParse(requestToken).success) throw new BrokerError("invalid_request");

    // Read the connection before touching credentials or the provider: a
    // callback may only finalize a connection that is still awaiting this
    // authorization. An already-connected connection must never be overwritten
    // by a duplicate or late callback.
    const record = await requireConnectionRecord(env, stateRecord.uid, connectionId);
    if (record.status !== "pending_authorization") throw new BrokerError("conflict");
    // Only the newest flow started for this connection may complete.
    if (!record.pendingStateHash || !constantTimeEqual(record.pendingStateHash, stateHash)) {
      throw new BrokerError("state_invalid");
    }

    const envelope = await requireCredentialEnvelope(env, stateRecord.uid, connectionId);
    const stored = await decryptCredentials(
      env,
      { uid: stateRecord.uid, connectionId, provider },
      envelope,
    );
    const now = new Date();
    const token = await adapter.completeAuthorization(env, stored, requestToken, now);
    const active = { ...stored, accessToken: token.accessToken };

    await putCredentialEnvelope(
      env,
      stateRecord.uid,
      connectionId,
      await encryptCredentials(env, { uid: stateRecord.uid, connectionId, provider }, active),
    );

    const next = withStatus(record, "connected", now, {
      tokenExpiresAt: token.tokenExpiresAt,
      lastErrorCode: null,
      syncLockUntil: null,
      pendingStateHash: null,
    });
    await putConnectionRecord(env, next);

    return redirect({ broker: "connected", provider, connection: connectionId });
  } catch (error) {
    const failure = asBrokerError(error);
    logBrokerFailure("callback.complete", { code: failure.code, provider, connectionId });
    // A completion failure must be visible to the user. Only a connection that
    // is still awaiting authorization is transitioned; a successful connection
    // (or one in another terminal state) is left untouched.
    await recordAuthorizationFailure(env, stateRecord.uid, connectionId, failure.code);
    return fail(failure.code, connectionId);
  }
};
