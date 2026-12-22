import { requireVerifiedIdentity } from "./_lib/auth";
import { handleOptions, jsonResponse, requireMethod } from "./_lib/http";
import type { PagesHandler } from "./_lib/types";

/**
 * GET /api/access — confirms the signed-in caller is verified and invited.
 *
 * Every protected endpoint applies the same gate; this route exists so the
 * dashboard can distinguish "not invited" from other failures before it
 * mounts any portfolio view. Uninvited callers receive 403 invitation_required.
 */
export const onRequestGet: PagesHandler = async ({ request, env }) => {
  const methodError = requireMethod(env, request, "GET");
  if (methodError) return methodError;
  const auth = await requireVerifiedIdentity(env, request);
  if (!auth.ok) return auth.response;
  return jsonResponse(env, request, { ok: true });
};

export const onRequestOptions: PagesHandler = async ({ request, env }) =>
  handleOptions(env, request) ?? new Response(null, { status: 204 });
