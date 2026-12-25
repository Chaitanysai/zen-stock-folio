import type { BrokerProviderPublic, BrokerProvidersResponse } from "../../../src/lib/brokers/contracts.ts";
import { BROKER_PROVIDER_LIST } from "../../../src/lib/brokers/registry.ts";
import { handleBrokerRoute, requireBrokerIdentity } from "./_lib/access.ts";
import { handleOptions, jsonResponse } from "../_lib/http.ts";
import type { PagesHandler } from "../_lib/types.ts";
import { providerEnableFlag, providerEnabled, adapterFor } from "./_lib/providers/index.ts";
import { brokerSetupState, callbackUrl, publicOrigin } from "./_lib/store.ts";

/**
 * GET /api/brokers/providers — documented capabilities plus this deployment's
 * enablement. The browser renders only what the server says is available and
 * shows `unavailableReason` / `availability` instead of a disabled control with
 * no explanation.
 *
 * `enabled` is true only when server storage, encryption keys and the public
 * origin are configured AND the operator has opted the provider in. It says
 * nothing about whether a live broker account works: that is proven only by a
 * connection test or sync, which need the user's own provider credentials.
 */
export const onRequestGet: PagesHandler = async ({ request, env }) =>
  handleBrokerRoute(env, request, "providers", async () => {
    const access = await requireBrokerIdentity(env, request, "brokerRead");
    if (!access.ok) return access.response;

    const setup = await brokerSetupState(env);
    const providers: BrokerProviderPublic[] = BROKER_PROVIDER_LIST.map((capability) => {
      const optedIn = providerEnabled(env, capability.id);
      const enabled = setup.ready && optedIn;
      const adapter = adapterFor(capability.id);
      // A callback is only meaningful when the adapter can both begin and
      // complete the browser flow. Groww is keys-only, so it must not
      // advertise a redirect URL it can never finish.
      const supportsCallback = Boolean(
        adapter.beginAuthorization && adapter.completeAuthorization,
      );
      const availability: BrokerProviderPublic["availability"] = !setup.ready
        ? "setup_required"
        : !optedIn
          ? "not_enabled"
          : "available";
      return {
        ...capability,
        enabled,
        availability,
        unavailableReason:
          availability === "setup_required"
            ? "Broker connection storage is not configured on this server."
            : availability === "not_enabled"
              ? `${capability.name} is not enabled in this environment (${providerEnableFlag(capability.id)} is not "true").`
              : null,
        setupIssues: setup.issues,
        callbackUrl: supportsCallback ? callbackUrl(env, capability.id) : null,
      };
    });

    const body: BrokerProvidersResponse = {
      providers,
      storeReady: setup.ready,
      setupIssues: setup.issues,
      callbackOrigin: publicOrigin(env),
    };
    return jsonResponse(env, request, body);
  });

export const onRequestOptions: PagesHandler = async ({ request, env }) =>
  handleOptions(env, request) ?? new Response(null, { status: 204 });
