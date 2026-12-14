# Fix AI Insights & Stock AI Chat Reliability

## Why
In production, both AI Insights portfolio analysis and Stock AI Chat fail with `503` ("AI service temporarily unavailable. Try again in a moment."). `functions/api/ai.ts` tries Groq (`llama-3.3-70b-versatile` / `llama-3.1-8b-instant`) and falls back only to `OPENROUTER_API_KEY`, which is not configured in production, ignoring the already-configured `OPENAI_API_KEY` and `GEMINI_API_KEY` secrets. In addition, `AIInsights.tsx` only invokes `fetchAnalysis()` on initial mount, leaving portfolio analysis stuck on `"Add stocks to get AI analysis."` when navigating directly to `/dashboard/insights` before portfolio sync hydrates `stocks`, while hardcoding `"Powered by Groq · Llama 3.3 70B"` regardless of response source.

## What Changes
- Keep Groq (`llama-3.3-70b-versatile`, then `llama-3.1-8b-instant`) as the primary provider in `functions/api/ai.ts`, adding standard `Accept` and `User-Agent` headers.
- Preserve `OPENROUTER_API_KEY` as an optional fallback, and add `OPENAI_API_KEY` (`gpt-4o-mini`, `gpt-4.1-mini`) and `GEMINI_API_KEY` (`gemini-3.5-flash-lite`) as explicit fallbacks using existing production secrets, returning `{ response, insights, source, model }` and logging only non-secret provider failure categories.
- Declare `GEMINI_API_KEY?: string` on `Env` in `functions/api/_lib/types.ts`.
- Fix `AIInsights.tsx` with a ref guard so initial analysis triggers once when `stocks` hydrates above zero, display the actual `source`/`model` returned by `/api/ai`, and correct the chat unavailable fallback label from `"AI analysis"` to `"AI chat"`.
- Add backend (`functions/api/ai.test.ts`) and frontend (`src/components/AIInsights.test.tsx`) regression tests.

## Impact
New capability `ai-insights-resilience`. Touches `functions/api/ai.ts`, `functions/api/_lib/types.ts`, `src/components/AIInsights.tsx`, and their test suites. Does not change Firebase Auth, Firestore, AssistZF, migrations, or production secrets/deployments.
