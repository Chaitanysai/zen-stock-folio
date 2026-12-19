import { onRequestGet } from "../functions/api/health";
import { errorResponse, jsonResponse } from "../functions/api/_lib/http";
import type { Env } from "../functions/api/_lib/types";

export default {
  async fetch(request: Request, env: Env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/local-health" && request.method === "GET" && env.PRICE_CACHE) {
      await env.PRICE_CACHE.put("v2:health", "ok");
      return jsonResponse(env, request, { kv: await env.PRICE_CACHE.get("v2:health") });
    }
    // Only exercise the existing unauthenticated rejection path.
    if (path === "/api/health" && request.method === "GET" && !request.headers.has("Authorization")) {
      return onRequestGet({ request, env, params: {} });
    }
    return errorResponse(env, request, 503, "External services disabled in V2 local mode", {}, "LOCAL_DISABLED");
  },
};
