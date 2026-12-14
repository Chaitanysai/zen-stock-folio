// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onRequestPost } from "./ai";
import { authedRequest, makeEnv, restoreIdentity, stubIdentity, upstreamJson } from "./_lib/testHelpers";
import { clearRateLimits } from "./_lib/ratelimit";

const URL = "https://zenfolio.pages.dev/api/ai";

beforeEach(() => stubIdentity("user-1"));
afterEach(() => {
  restoreIdentity();
  vi.unstubAllGlobals();
  clearRateLimits();
});

const chatRequest = (env: Record<string, unknown> = {}) =>
  onRequestPost({
    request: authedRequest(URL, {
      type: "chat",
      messages: [{ role: "user", content: "How is my portfolio doing?" }],
      portfolioContext: "Invested ₹100,000; P&L +8%.",
    }),
    env: makeEnv(env),
    params: {},
  });

describe("POST /api/ai", () => {
  it("requires authentication (no open LLM proxy)", async () => {
    const res = await onRequestPost({
      request: new Request(URL, { method: "POST", body: JSON.stringify({ type: "chat", messages: [] }) }),
      env: makeEnv(),
      params: {},
    });
    expect(res.status).toBe(401);
  });

  it("serves Groq first and returns the preserved contract", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toContain("api.groq.com");
      return upstreamJson({ choices: [{ message: { content: "You are up 8%." } }] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await chatRequest({ GROQ_API_KEY: "groq-secret" });
    const body = (await res.json()) as { response: string; insights: string; source: string; model: string };

    expect(res.status).toBe(200);
    expect(body.response).toBe("You are up 8%.");
    expect(body.insights).toBe("You are up 8%.");
    expect(body.source).toBe("groq");
    expect(body.model).toBe("llama-3.3-70b-versatile");
    expect(JSON.stringify(body)).not.toContain("groq-secret");
  });

  it("falls back to OpenRouter when Groq is rate-limited on both models", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("api.groq.com")) return upstreamJson({ error: { message: "rate" } }, 429);
      return upstreamJson({ choices: [{ message: { content: "From OpenRouter." } }] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await chatRequest({ GROQ_API_KEY: "g", OPENROUTER_API_KEY: "o" });
    const body = (await res.json()) as { source: string; model: string; response: string };
    expect(body.source).toBe("openrouter");
    expect(body.model).toBe("meta-llama/llama-3.3-70b-instruct:free");
    expect(body.response).toBe("From OpenRouter.");
  });

  it("falls back to OpenAI when Groq fails and OpenRouter is unconfigured", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("api.groq.com")) return upstreamJson({ error: { message: "invalid" } }, 401);
      expect(String(input)).toContain("api.openai.com");
      return upstreamJson({ choices: [{ message: { content: "From OpenAI." } }] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await chatRequest({ GROQ_API_KEY: "groq-secret", OPENAI_API_KEY: "openai-secret" });
    const body = (await res.json()) as { source: string; model: string; response: string };
    expect(res.status).toBe(200);
    expect(body.source).toBe("openai");
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.response).toBe("From OpenAI.");
    // 401 on Groq stops Groq immediately after 1 attempt, then 1 OpenAI attempt.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(body)).not.toContain("openai-secret");
    expect(JSON.stringify(body)).not.toContain("groq-secret");
  });

  it("falls back to Gemini when Groq and OpenAI fail", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("api.groq.com")) return upstreamJson({}, 503);
      if (url.includes("api.openai.com")) return upstreamJson({}, 429);
      expect(url).toContain("generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
      expect(url).not.toContain("gemini-secret");
      const headers = new Headers(init?.headers);
      expect(headers.get("x-goog-api-key")).toBe("gemini-secret");
      const sent = JSON.parse(String(init?.body)) as {
        systemInstruction?: { parts?: Array<{ text: string }> };
        contents?: Array<{ role: string; parts: Array<{ text: string }> }>;
      };
      expect(sent.systemInstruction?.parts?.[0]?.text).toContain("Invested ₹100,000");
      expect(sent.contents).toEqual([{ role: "user", parts: [{ text: "How is my portfolio doing?" }] }]);
      return upstreamJson({ candidates: [{ content: { parts: [{ text: "From Gemini." }] } }] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await chatRequest({
      GROQ_API_KEY: "g",
      OPENAI_API_KEY: "o",
      GEMINI_API_KEY: "gemini-secret",
    });
    const body = (await res.json()) as { source: string; model: string; response: string };
    expect(res.status).toBe(200);
    expect(body.source).toBe("gemini");
    expect(body.model).toBe("gemini-3.5-flash-lite");
    expect(body.response).toBe("From Gemini.");
    expect(JSON.stringify(body)).not.toContain("gemini-secret");
  });

  it("returns 503 when the whole finite chain fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => upstreamJson({}, 500)));
    const res = await chatRequest({ GROQ_API_KEY: "g", OPENROUTER_API_KEY: "o", OPENAI_API_KEY: "oa", GEMINI_API_KEY: "gm" });
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("AI service temporarily unavailable. Try again in a moment.");
  });

  it("enforces input bounds and stops after a bounded number of attempts", async () => {
    const fetchMock = vi.fn(async () => upstreamJson({}, 500));
    vi.stubGlobal("fetch", fetchMock);
    await chatRequest({ GROQ_API_KEY: "g", OPENROUTER_API_KEY: "o" });
    // 2 Groq models + 2 OpenRouter models — the chain is finite.
    expect(fetchMock).toHaveBeenCalledTimes(4);

    const oversizedContext = await onRequestPost({
      request: authedRequest(URL, {
        type: "analysis",
        portfolioContext: "x".repeat(17_000),
      }),
      env: makeEnv({ GROQ_API_KEY: "g" }),
      params: {},
    });
    expect(oversizedContext.status).toBe(400);
  });

  it("rate-limits at 10/min per user", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => upstreamJson({ choices: [{ message: { content: "ok" } }] })));
    const env = makeEnv({ GROQ_API_KEY: "g" });
    let last: Response | null = null;
    for (let i = 0; i < 12; i++) {
      last = await chatRequest({ GROQ_API_KEY: "g" });
      if (last.status === 429) break;
    }
    expect(last?.status).toBe(429);
    void env;
  });
});
