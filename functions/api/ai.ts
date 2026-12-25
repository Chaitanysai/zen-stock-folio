import { z } from "zod";
import { requireVerifiedIdentity } from "./_lib/auth";
import { checkRateLimit, RATE_LIMITS } from "./_lib/ratelimit";
import { errorResponse, handleOptions, jsonResponse, readJsonBody, retryAfterHeader } from "./_lib/http";
import { fetchJson } from "./_lib/upstream";
import type { PagesHandler } from "./_lib/types";

/**
 * POST /api/ai — portfolio analysis + chat (Groq only).
 * Contract preserved from api/ai.ts: { response, insights, source }.
 *
 * Changes from the Vercel version, all deliberate: requires a Firebase ID
 * token (this endpoint spends LLM quota and must never be an open proxy),
 * 10/min per-user rate limit, 32 KB body cap with schema validation and
 * hard input-size limits, and at most two Groq attempts.
 * Never echo upstream errors to the client.
 */

const GROQ_TIMEOUT_MS = 15_000;
export const GROQ_MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"] as const;
const MAX_CONTEXT_CHARS = 16_000;
const MAX_MESSAGE_CHARS = 8_000;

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

const callGroq = async (
  apiKey: string | undefined,
  messages: ChatMessage[],
): Promise<string | null> => {
  if (!apiKey) return null;

  for (const model of GROQ_MODELS) {
    const result = await fetchJson<{ choices?: Array<{ finish_reason?: string; message?: { content?: string } }> }>(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          max_completion_tokens: 1200,
          reasoning_effort: "low",
          include_reasoning: false,
          temperature: 0.7,
          stream: false,
        }),
      },
      GROQ_TIMEOUT_MS,
    );

    if (result.ok) {
      const choice = result.data.choices?.[0];
      const content = choice?.message?.content;
      if (choice?.finish_reason !== "length" && typeof content === "string" && content.trim()) return content;
      continue;
    }
    // 429 (rate limit) and transient errors: try the next model. Auth errors
    // (401/403) will fail for every model — stop this provider entirely.
    if (result.status === 401 || result.status === 403) break;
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

  const text = await callGroq(env.GROQ_API_KEY, messages);
  if (!text) {
    return errorResponse(env, request, 503, "AI service temporarily unavailable. Try again in a moment.");
  }

  return jsonResponse(env, request, { response: text, insights: text, source: "groq" });
};

export const onRequestOptions: PagesHandler = async ({ request, env }) =>
  handleOptions(env, request) ?? new Response(null, { status: 204 });
