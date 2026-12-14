# Design — Issue 3: AI Insights & Stock AI Chat Fallback Resilience

## Backend Provider Chain (`functions/api/ai.ts`)
1. Preserve Firebase ID-token verification (`requireVerifiedIdentity`), 10/min rate limiting, 32 KB body cap, and Zod schema validation.
2. Keep the finite fallback chain starting with the approved primary provider:
   - **Primary:** Groq (`env.GROQ_API_KEY`) — `llama-3.3-70b-versatile`, then `llama-3.1-8b-instant`, with `Content-Type: application/json`, `Accept: application/json`, and `User-Agent: ZenFolio/1.0`.
   - **Optional OpenRouter fallback:** (`env.OPENROUTER_API_KEY`) — `meta-llama/llama-3.3-70b-instruct:free`, then `meta-llama/llama-3.1-8b-instruct:free` (skipped cleanly when `OPENROUTER_API_KEY` is unset).
   - **OpenAI fallback:** (`env.OPENAI_API_KEY`) — `gpt-4o-mini`, then `gpt-4.1-mini` via `https://api.openai.com/v1/chat/completions`.
   - **Gemini fallback:** (`env.GEMINI_API_KEY`) — `gemini-3.5-flash-lite` via `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `x-goog-api-key` header, `systemInstruction`, `contents` (`user` / `model` roles), and `generationConfig` (`maxOutputTokens: 1200`, `temperature: 0.7`).
3. On auth/quota failures (`401`, `402`, `403`, or quota `429`), stop trying further models on that provider immediately and advance to the next provider.
4. Return `{ response: text, insights: text, source, model }` so callers know which provider and model actually answered. Emit structured `console.warn` diagnostics containing only `provider`, `model`, and HTTP status / error category (never API keys or upstream error bodies). If all configured providers fail, return `503` `"AI service temporarily unavailable. Try again in a moment."`.

## Frontend Behavior (`src/components/AIInsights.tsx`)
1. **Initial analysis hydration:** Track `autoRequestedRef = useRef(false)` and trigger `fetchAnalysis()` once when `stocks.length > 0 && !autoRequestedRef.current`. Manual refresh remains user-initiated via the Refresh button.
2. **Honest provider/model attribution:** Track the active `providerMeta` (`{ source, model }`) returned by `/api/ai` (defaulting to Groq · Llama 3.3 70B before a response arrives) and render a human-readable label in both the Portfolio Analysis header and Stock AI Chat footer so fallback responses are never misattributed.
3. **Chat unavailable fallback:** Pass `"AI chat"` (instead of `"AI analysis"`) to `getApiUnavailableMessage` in `sendMessage`'s catch path.
