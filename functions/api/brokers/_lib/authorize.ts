import type { Env } from "../../_lib/types.ts";
import type { CredentialBundle } from "./crypto.ts";
import { BrokerError } from "./errors.ts";
import { adapterFor } from "./providers/index.ts";
import {
  bindingSetCookie,
  createAuthorizationState,
  hashAuthorizationState,
  STATE_TTL_MS,
} from "./state.ts";
import type { BrokerConnectionRecord } from "./store.ts";
import { callbackUrl, putAuthorizationState } from "./store.ts";

/**
 * Issues a one-time state value and the provider authorization URL.
 *
 * KV holds only the SHA-256 hash of the state; the raw value travels to the
 * provider. The state is bound three ways: to the verified uid and connection
 * (in the KV record), to this browser (hash of an HttpOnly binding cookie the
 * caller must set from `setCookie`), and to the connection's newest flow (the
 * caller must persist `stateHash` on the connection record, so starting a new
 * flow invalidates every older login URL).
 */
export const startAuthorization = async (
  env: Env,
  record: BrokerConnectionRecord,
  credentials: CredentialBundle,
  now: Date,
): Promise<{
  authorizationUrl: string;
  expiresAt: string;
  callbackUrl: string;
  stateHash: string;
  setCookie: string;
}> => {
  const adapter = adapterFor(record.provider);
  if (!adapter.beginAuthorization) throw new BrokerError("unsupported_method");
  const callback = callbackUrl(env, record.provider);
  if (!callback) throw new BrokerError("setup_required", "BROKER_PUBLIC_ORIGIN is not configured");

  const state = createAuthorizationState();
  const stateHash = await hashAuthorizationState(state);
  const binding = createAuthorizationState();
  const bindingHash = await hashAuthorizationState(binding);
  const start = await adapter.beginAuthorization(env, credentials, state, now);

  // The provider controls nothing about our expiry: clamp to the state TTL.
  const providerExpiry = Date.parse(start.expiresAt);
  const ceiling = now.getTime() + STATE_TTL_MS;
  const expiresAt = new Date(
    Number.isNaN(providerExpiry) ? ceiling : Math.min(providerExpiry, ceiling),
  ).toISOString();

  await putAuthorizationState(env, record.provider, stateHash, {
    uid: record.uid,
    provider: record.provider,
    connectionId: record.id,
    createdAt: now.toISOString(),
    expiresAt,
    bindingHash,
  });

  return {
    authorizationUrl: start.authorizationUrl,
    expiresAt,
    callbackUrl: callback,
    stateHash,
    setCookie: bindingSetCookie(binding),
  };
};
