## ADDED Requirements

### Requirement: Finite Multi-Provider Fallback for AI Insights and Chat
`POST /api/ai` SHALL preserve Groq (`llama-3.3-70b-versatile`, then `llama-3.1-8b-instant`) as the primary provider, preserve OpenRouter when `OPENROUTER_API_KEY` is configured, and fall back to OpenAI (`OPENAI_API_KEY`) and Gemini (`GEMINI_API_KEY`) when earlier providers fail or are unconfigured, returning `{ response, insights, source, model }` without exposing secrets or upstream error payloads.

#### Scenario: Primary Groq succeeds
- **WHEN** `GROQ_API_KEY` is configured and Groq returns a valid completion
- **THEN** `POST /api/ai` returns status `200` with `source: "groq"` and the responding Groq model id without calling fallback providers

#### Scenario: Groq fails and configured OpenAI or Gemini fallback answers
- **WHEN** Groq fails (or `GROQ_API_KEY` is absent) and `OPENROUTER_API_KEY` is absent, while `OPENAI_API_KEY` or `GEMINI_API_KEY` is configured
- **THEN** `POST /api/ai` advances deterministically through OpenAI and Gemini in a bounded chain, returns status `200` with the responding `source` and `model`, and never echoes keys or raw upstream error bodies

#### Scenario: All configured providers fail
- **WHEN** every configured provider in the finite chain fails or times out
- **THEN** `POST /api/ai` returns status `503` with `{"error":"AI service temporarily unavailable. Try again in a moment."}`

### Requirement: Hydrated Portfolio Analysis and Honest Provider Attribution
`AIInsights` SHALL trigger initial portfolio analysis once when `stocks` hydrates above zero, label Stock AI Chat unavailability as `"AI chat"`, and display the actual provider and model returned by `/api/ai`.

#### Scenario: Deep-link hydration on AI Insights
- **WHEN** `AIInsights` mounts with `stocks` initially empty and `stocks` subsequently updates to a non-empty array
- **THEN** `AIInsights` invokes `POST /api/ai` (`type: "analysis"`) automatically once without re-running on subsequent unrelated re-renders

#### Scenario: Fallback provider attribution in UI
- **WHEN** `POST /api/ai` returns `source: "openai"` or `source: "gemini"` with a `model` id
- **THEN** `AIInsights` displays the responding provider and model name in the Portfolio Analysis subtitle and Stock AI Chat footer instead of claiming Groq answered
