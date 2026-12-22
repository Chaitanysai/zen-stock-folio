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
    const body = (await res.json()) as { response: string; insights: string; source: string };

    expect(res.status).toBe(200);
    expect(body.response).toBe("You are up 8%.");
    expect(body.insights).toBe("You are up 8%.");
    expect(body.source).toBe("groq");
    expect(JSON.stringify(body)).not.toContain("groq-secret");
  });

  it("sends analysis to Groq with the bounded GPT-OSS payload", async () => {
    const mock = vi.fn().mockResolvedValue(upstreamJson({
      choices: [{ finish_reason: "stop", message: { content: "Coverage is partial.", reasoning: "private" } }],
    }));
    vi.stubGlobal("fetch", mock);
    const res = await onRequestPost({
      request: authedRequest(URL, { type: "analysis", portfolioSummary: "One unpriced holding" }),
      env: makeEnv({ GROQ_API_KEY: "test-key" }),
      params: {},
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ response: "Coverage is partial.", insights: "Coverage is partial.", source: "groq" });
    expect(mock).toHaveBeenCalledTimes(1);
    const [url, init] = mock.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    expect(JSON.parse(init.body)).toEqual({
      model: "openai/gpt-oss-120b", stream: false, temperature: 0.7,
      max_completion_tokens: 1200, reasoning_effort: "low", include_reasoning: false,
      messages: [
        { role: "system", content: expect.any(String) },
        { role: "user", content: expect.stringContaining("One unpriced holding") },
      ],
    });
  });

  it.each([400, 404, 429, 503])("retries chat on Groq 20B after %i", async (status) => {
    const mock = vi.fn()
      .mockResolvedValueOnce(upstreamJson({}, status))
      .mockResolvedValueOnce(upstreamJson({ choices: [{ message: { content: "Recovered" } }] }));
    vi.stubGlobal("fetch", mock);
    const res = await chatRequest({ GROQ_API_KEY: "g" });
    expect(await res.json()).toMatchObject({ source: "groq", response: "Recovered" });
    expect(mock.mock.calls.map(([, init]) => JSON.parse(init.body).model))
      .toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  });

  it.each([[401, 1], [403, 1], [429, 2], [500, 2]])("sanitizes Groq %i and stays Groq-only", async (status, attempts) => {
    const mock = vi.fn(async () => upstreamJson({ error: "private detail test-key" }, status));
    vi.stubGlobal("fetch", mock);
    const res = await chatRequest({ GROQ_API_KEY: "test-key", OPENROUTER_API_KEY: "unused" });
    expect(res.status).toBe(503);
    expect(mock).toHaveBeenCalledTimes(attempts);
    expect(mock).toHaveBeenCalledWith("https://api.groq.com/openai/v1/chat/completions", expect.anything());
    expect(await res.text()).not.toMatch(/private detail|test-key|unused/);
  });

  it("rejects truncated and reasoning-only replies", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(upstreamJson({ choices: [{ finish_reason: "length", message: { content: "Partial" } }] }))
      .mockResolvedValueOnce(upstreamJson({ choices: [{ message: { reasoning: "private" } }] })));
    expect((await chatRequest({ GROQ_API_KEY: "g" })).status).toBe(503);
  });

  it("enforces input bounds", async () => {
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
