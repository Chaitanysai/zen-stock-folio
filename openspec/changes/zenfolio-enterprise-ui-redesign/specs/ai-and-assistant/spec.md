# Spec Delta

## Purpose

Defines the visual integration and workspace role of AssistZF and AI Insights as secondary contextual productivity tools while preserving the Gemini provider implementation and all read-only safety constraints.

## ADDED Requirements

### Requirement: AssistZF as a secondary contextual productivity drawer
The system SHALL integrate the AssistZF trigger cleanly into the workspace chrome alongside the existing `⌘/Ctrl+J` shortcut instead of a heavy floating decorative FAB, and style the slide-over drawer, suggested prompts, message thread, structured cards, and composer cleanly within the enterprise token system.

#### Scenario: Opening and using AssistZF without dominating the workspace
- **WHEN** a signed-in user opens AssistZF via the header trigger or keyboard shortcut
- **THEN** the slide-over panel renders structured cards, restricted non-clickable links (`<span>`), dropped images, and read-only status badges (`Read-only` / `Fallback`) without obscuring primary navigation or mutating portfolio data

### Requirement: AI Insights visual alignment and honest provider framing
The system SHALL redesign the AI Insights section with standard workspace card surfaces, clean markdown typography, and action states while avoiding misleading static provider claims when legacy `/api/ai` fallback providers vary.

#### Scenario: Requesting portfolio analysis or chat on AI Insights
- **WHEN** a user runs Portfolio Analysis or asks a question in AI Insights
- **THEN** loading, error, rate-limit, and markdown answer panels match the enterprise design system cleanly while leaving backend `/api/ai` routing untouched

### Requirement: Complete preservation of Gemini runtime and seven read-only tools
The system SHALL preserve `functions/api/assistant/_lib/provider.ts` (Gemini primary -> OpenAI -> Groq -> deterministic fallback), all seven read-only tools, strict Zod schemas, secret redaction, untrusted-data fencing, and mutation-claim filtering completely unchanged.

#### Scenario: Invoking any AssistZF conversation turn after UI redesign
- **WHEN** AssistZF sends a chat request through `/api/assistant/chat`
- **THEN** request payloads, page context (`section`, `ticker`, `market`), tool catalog parity, and read-only server behavior match the pre-redesign `feat/assistzf-gemini-provider` baseline identically
