# Tasks — Fix AI Insights & Stock AI Chat Reliability

## 1. Specification & Verification Baseline
- [x] 1.1 Create and strictly validate OpenSpec change `fix-ai-insights-fallback`.

## 2. Backend (`/api/ai`)
- [x] 2.1 Add `GEMINI_API_KEY?: string` to `Env` in `functions/api/_lib/types.ts`.
- [x] 2.2 Update `functions/api/ai.ts` to keep Groq primary (with `Accept` and `User-Agent` headers), preserve OpenRouter when configured, add OpenAI and Gemini fallbacks using existing production secrets, return `source` and `model`, and log only non-secret failure categories.

## 3. Frontend (`src/components/AIInsights.tsx`)
- [x] 3.1 Add a ref guard so initial portfolio analysis runs once when `stocks` hydrates above zero.
- [x] 3.2 Render the actual `source`/`model` returned by `/api/ai` in Portfolio Analysis and Stock AI Chat, and fix the `sendMessage` unavailable-message label to `"AI chat"`.

## 4. Regression Tests & Checks
- [x] 4.1 Extend `functions/api/ai.test.ts` to cover Groq primary, OpenRouter/OpenAI/Gemini fallback progression, auth/quota short-circuiting, `source`/`model` output, and secret redaction.
- [x] 4.2 Extend `src/components/AIInsights.test.tsx` to cover async `stocks` hydration triggering analysis once, honest fallback provider/model display, and `"AI chat"` unavailable error wording.
- [x] 4.3 Run `npm run test:functions`, `npm run typecheck:functions`, `npm run test`, `tsc -p tsconfig.app.json --noEmit`, `vite build`, and `openspec validate fix-ai-insights-fallback --strict`.
