import { z } from "zod";
import { requireVerifiedIdentity } from "./_lib/auth";
import { checkRateLimit, RATE_LIMITS } from "./_lib/ratelimit";
import { errorResponse, handleOptions, jsonResponse, readJsonBody, retryAfterHeader } from "./_lib/http";
import { fetchJson } from "./_lib/upstream";
import type { PagesHandler } from "./_lib/types";

/**
 * POST /api/ai — portfolio analysis + chat (Groq primary; OpenRouter, OpenAI,
 * and Gemini fallbacks).
 * Contract preserved from api/ai.ts: { response, insights, source, model }.
 *
 * Security & bounding: requires a Firebase ID token, 10/min per-user rate
 * limit, 32 KB body cap with schema validation, and a FINITE fallback chain:
 * Groq (2 models) → OpenRouter (2 models, if configured) → OpenAI (2 models) →
 * Gemini (1 model) → 503. No secrets and no upstream error bodies are ever
 * logged or echoed to the client.
 */

const GROQ_TIMEOUT_MS = 15_000;
const OPENROUTER_TIMEOUT_MS = 20_000;
const OPENAI_TIMEOUT_MS = 15_000;
const GEMINI_TIMEOUT_MS = 15_000;
const MAX_CONTEXT_CHARS = 16_000;
const MAX_MESSAGE_CHARS = 8_000;

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const USER_AGENT = "ZenFolio/1.0";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(MAX_MESSAGE_CHARS),
});

const bodySchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("chat"),
    messages: z.array(messageSchema).min(1).max(24),
    portfolioContext: z.string().max(MAX_CONTEXT_CHARS).optional(),
  }),
  z.object({
    type: z.enum(["analysis", "portfolio", "risk", "trade"]),
    prompt: z.string().max(MAX_MESSAGE_CHARS).optional(),
    portfolioSummary: z.string().max(MAX_CONTEXT_CHARS).optional(),
    portfolioContext: z.string().max(MAX_CONTEXT_CHARS).optional(),
    tradeData: z.string().max(MAX_MESSAGE_CHARS).optional(),
    question: z.string().max(2000).optional(),
  }),
]);

type AiBody = z.infer<typeof bodySchema>;
type AiSource = "groq" | "openrouter" | "openai" | "gemini";
type AiReply = { text: string; source: AiSource; model: string };

const buildSystemPrompt = (portfolioContext?: string): string => {
  const base = `You are an expert Indian stock market analyst and portfolio advisor.
You specialize in NSE/BSE equities. Always use ₹ for currency.
Be concise, direct, and actionable. Format with markdown where helpful.
Today's date context: Indian markets (NSE/BSE), IST timezone.`;

  if (!portfolioContext) return base;
  return `${base}

User's current portfolio context:
${portfolioContext}

Use this data when answering questions. If asked about specific stocks, refer to their actual positions.`;
};

type ChatMessage = { role: string; content: string };

const logProviderFailure = (source: AiSource, model: string, status?: number): void => {
  console.warn(JSON.stringify({
    scope: "ai",
    event: "provider_failed",
    provider: source,
    model,
    status: status ?? "network_or_empty",
  }));
};

const callOpenAiCompatible = async (
  source: Exclude<AiSource, "gemini">,
  url: string,
  apiKey: string | undefined,
  models: string[],
  messages: ChatMessage[],
  timeoutMs: number,
): Promise<AiReply | null> => {
  if (!apiKey) return null;

  for (const model of models) {
    const result = await fetchJson<{ choices?: Array<{ message?: { content?: string } }> }>(
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": USER_AGENT,
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 1200,
          temperature: 0.7,
          stream: false,
        }),
      },
      timeoutMs,
    );

    if (result.ok) {
      const content = result.data.choices?.[0]?.message?.content?.trim();
      if (content) return { text: content, source, model };
      logProviderFailure(source, model);
      continue;
    }

    logProviderFailure(source, model, result.status);
    // Auth/billing rejections apply to the API key, not the specific model.
    if (result.status === 401 || result.status === 402 || result.status === 403) break;
  }
  return null;
};

const callGemini = async (
  apiKey: string | undefined,
  models: string[],
  messages: ChatMessage[],
  timeoutMs: number,
): Promise<AiReply | null> => {
  if (!apiKey) return null;

  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  for (const model of models) {
    const result = await fetchJson<{
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    }>(
      `${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": USER_AGENT,
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
          contents,
          generationConfig: {
            maxOutputTokens: 1200,
            temperature: 0.7,
          },
        }),
      },
      timeoutMs,
    );

    if (result.ok) {
      const parts = result.data.candidates?.[0]?.content?.parts;
      const content = Array.isArray(parts)
        ? parts.map((p) => (typeof p.text === "string" ? p.text : "")).join("").trim()
        : "";
      if (content) return { text: content, source: "gemini", model };
      logProviderFailure("gemini", model);
      continue;
    }

    logProviderFailure("gemini", model, result.status);
    if (result.status === 401 || result.status === 402 || result.status === 403) break;
  }
  return null;
};

export const onRequestPost: PagesHandler = async ({ request, env }) => {
  const auth = await requireVerifiedIdentity(env, request);
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(
    `${auth.identity.uid}:ai`,
    RATE_LIMITS.ai.limit,
    RATE_LIMITS.ai.windowMs,
  );
  if (!rl.allowed) {
    return errorResponse(env, request, 429, "Rate limit exceeded", retryAfterHeader(rl.resetInMs));
  }

  const body = await readJsonBody(env, request, 32 * 1024);
  if (!body.ok) return body.response;

  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse(env, request, 400, "Invalid request: expected a valid type with bounded fields");
  }
  const input: AiBody = parsed.data;

  let messages: ChatMessage[];
  if (input.type === "chat") {
    messages = [
      { role: "system", content: buildSystemPrompt(input.portfolioContext) },
      ...input.messages.slice(-12),
    ];
  } else {
    let userPrompt = "";
    if (typeof input.prompt === "string" && input.prompt.trim()) {
      userPrompt = input.prompt;
    } else if (input.type === "analysis" || input.type === "portfolio") {
      userPrompt = `Analyze this portfolio and give key insights, risks, and actionable recommendations:\n\n${input.portfolioSummary || input.portfolioContext || "No data provided"}`;
      if (input.question) userPrompt += `\n\nSpecific question: ${input.question}`;
    } else if (input.type === "risk") {
      userPrompt = `Identify key risks in this portfolio and suggest mitigations:\n\n${input.portfolioSummary ?? ""}`;
    } else {
      userPrompt = `Analyze this trade/position and give specific advice:\n\n${input.tradeData ?? ""}`;
    }
    messages = [
      { role: "system", content: buildSystemPrompt(input.portfolioContext) },
      { role: "user", content: userPrompt },
    ];
  }

  // Finite chain: Groq (primary) → OpenRouter (optional) → OpenAI → Gemini → 503.
  const reply =
    (await callOpenAiCompatible(
      "groq",
      "https://api.groq.com/openai/v1/chat/completions",
      env.GROQ_API_KEY,
      ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
      messages,
      GROQ_TIMEOUT_MS,
    )) ??
    (await callOpenAiCompatible(
      "openrouter",
      "https://openrouter.ai/api/v1/chat/completions",
      env.OPENROUTER_API_KEY,
      ["meta-llama/llama-3.3-70b-instruct:free", "meta-llama/llama-3.1-8b-instruct:free"],
      messages,
      OPENROUTER_TIMEOUT_MS,
    )) ??
    (await callOpenAiCompatible(
      "openai",
      "https://api.openai.com/v1/chat/completions",
      env.OPENAI_API_KEY,
      ["gpt-4o-mini", "gpt-4.1-mini"],
      messages,
      OPENAI_TIMEOUT_MS,
    )) ??
    (await callGemini(
      env.GEMINI_API_KEY,
      ["gemini-3.5-flash-lite"],
      messages,
      GEMINI_TIMEOUT_MS,
    ));

  if (!reply) {
    return errorResponse(env, request, 503, "AI service temporarily unavailable. Try again in a moment.");
  }

  return jsonResponse(env, request, {
    response: reply.text,
    insights: reply.text,
    source: reply.source,
    model: reply.model,
  });
};

export const onRequestOptions: PagesHandler = async ({ request, env }) =>
  handleOptions(env, request) ?? new Response(null, { status: 204 });
