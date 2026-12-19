# Spec Delta

## Purpose

Hardens the `GET /api/index-history` backend endpoint and its Yahoo Finance
historical adapter so production requests send browser-like headers, enforce
verified-identity authentication parity, return JSON `405` for unsupported
methods, align `cached` as a boolean, exercise genuine warm-cache stale
fallback, and handle valid empty cached months deliberately.

## ADDED Requirements

### Requirement: Browser-like upstream headers and safe error handling

The historical Yahoo Finance adapter SHALL send the established browser-like
`User-Agent`, `Accept`, and `Accept-Language` headers on every chart request,
preserving the `8000ms` request timeout without adding unbounded retries.

Upstream HTTP `429` HTML pages, `5xx` responses, timeouts, network errors,
malformed JSON, and unusable historical values SHALL never leak raw upstream
HTML, headers, URLs, or credentials to clients.

#### Scenario: Upstream Yahoo request includes browser-like headers

- **WHEN** the backend fetches daily history from Yahoo Finance's chart endpoint
- **THEN** the outbound request includes browser-like `User-Agent`, `Accept`, and `Accept-Language` headers and enforces the `8000ms` timeout

#### Scenario: Upstream returns HTTP 429 HTML or 5xx error

- **WHEN** Yahoo Finance responds with HTTP `429` containing an HTML body or an HTTP `5xx` error
- **THEN** the adapter fails safely without exposing HTML or upstream internals, and the endpoint returns `503` if no cached fallback is available

#### Scenario: Upstream returns malformed JSON or unusable close values

- **WHEN** Yahoo Finance returns invalid JSON, non-finite/null/non-positive closes, or an error payload
- **THEN** invalid session entries are discarded or rejected safely without crashing or returning corrupt numeric values

### Requirement: Verified identity authentication and HTTP method discipline

`GET /api/index-history` SHALL authenticate callers using
`requireVerifiedIdentity`, matching all other authenticated ZenFolio API
endpoints.

Unsupported HTTP methods SHALL receive a JSON `405 Method Not Allowed` response
with an `Allow: GET, OPTIONS` header without disrupting `OPTIONS` CORS
preflight handling.

#### Scenario: Unauthenticated request

- **WHEN** a caller omits or sends an invalid Firebase ID token
- **THEN** the endpoint responds with HTTP `401` and does not contact upstream providers

#### Scenario: Unverified email caller

- **WHEN** a caller presents a valid Firebase ID token whose email is not verified
- **THEN** the endpoint responds with HTTP `403` indicating email verification is required and does not contact upstream providers

#### Scenario: Unsupported HTTP method

- **WHEN** a caller sends `POST`, `PUT`, `DELETE`, or `PATCH` to `/api/index-history`
- **THEN** the endpoint responds with HTTP `405` JSON and `Allow: GET, OPTIONS`, while `OPTIONS` continues to return CORS preflight headers

### Requirement: Boolean cache contract, warm-cache stale fallback, and valid empty cache handling

The response field `cached` SHALL be a boolean (`true` when served from cache,
`false` when freshly fetched).

For the live (current) calendar month, KV retention (`24h`) SHALL exceed the
freshness window (`15m`) so that a warm cached entry remains available for stale
fallback (`200`, `cached: true`, `stale: true`) when an upstream refresh fails.

A valid cached month containing zero trading sessions SHALL be returned as
HTTP `200` with `sessions: []` rather than misclassified as a `503` outage.

#### Scenario: Warm live-month cache falls back on upstream failure

- **WHEN** a live-month KV entry is older than `15m` but within its `24h` retention window and the upstream refresh fails
- **THEN** the endpoint returns HTTP `200` with the cached sessions, `cached: true`, and `stale: true`

#### Scenario: Valid empty cached month

- **WHEN** a cached month contains an empty `sessions` array and no unrecovered upstream failure occurred
- **THEN** the endpoint returns HTTP `200` with `sessions: []` and `cached: true`
