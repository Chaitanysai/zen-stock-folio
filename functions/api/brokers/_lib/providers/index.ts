import type { BrokerProviderId } from "../../../../../src/lib/brokers/contracts.ts";
import type { Env } from "../../../_lib/types.ts";
import type { BrokerAdapter } from "../adapter.ts";
import { BrokerError } from "../errors.ts";
import { growwAdapter } from "./groww.ts";
import { upstoxAdapter } from "./upstox.ts";
import { zerodhaAdapter } from "./zerodha.ts";

const ADAPTERS: Record<BrokerProviderId, BrokerAdapter> = {
  zerodha: zerodhaAdapter,
  groww: growwAdapter,
  upstox: upstoxAdapter,
};

export const adapterFor = (provider: BrokerProviderId): BrokerAdapter => {
  const adapter = ADAPTERS[provider];
  if (!adapter) throw new BrokerError("unsupported_provider");
  return adapter;
};

/**
 * Enablement is opt-in and fails closed: a provider is usable only when an
 * operator has set its flag to the literal string "true". An absent, empty or
 * misspelled flag leaves it disabled, so a deployment never exposes a broker
 * integration by default. Shared multi-user Kite access is a separate
 * capability and stays unavailable.
 */
const ENABLE_FLAG: Record<BrokerProviderId, keyof Env> = {
  zerodha: "BROKER_ZERODHA_ENABLED",
  groww: "BROKER_GROWW_ENABLED",
  upstox: "BROKER_UPSTOX_ENABLED",
};

export const providerEnableFlag = (provider: BrokerProviderId): string => ENABLE_FLAG[provider];

export const providerEnabled = (env: Env, provider: BrokerProviderId): boolean => {
  const flag = ENABLE_FLAG[provider];
  return typeof env[flag] === "string" && (env[flag] as string).trim() === "true";
};

export const assertProviderEnabled = (env: Env, provider: BrokerProviderId): void => {
  if (!providerEnabled(env, provider)) throw new BrokerError("provider_disabled");
};
