## ADDED Requirements

### Requirement: Restored dashboard, broker sync, calendar, and assistant safeguards
The system SHALL expose restored Market Calendar, read-only Broker sync, read-only Assistant, and API security middleware behind existing fail-closed authentication and invitation gates.

#### Scenario: API security headers
- **WHEN** any `/api/*` endpoint responds with success, client error, preflight refusal, or server error
- **THEN** middleware applies the configured security headers and preserves the single Firebase Auth and Firestore backend contract.

#### Scenario: Disabled or unconfigured broker integrations
- **WHEN** broker storage, encryption keys, public origin, or provider enablement flags are absent
- **THEN** broker endpoints fail closed with `setup_required` or `provider_disabled`, and disconnected broker rows remain hidden from live views while preserving stored history.

#### Scenario: Market calendar coverage keys
- **WHEN** `/api/index-history` caches monthly index history in `PRICE_CACHE`
- **THEN** it preserves the `hist:{INDEX}:{YYYY-MM}` key shape and reports only measured session coverage without fabricating missing sessions.

#### Scenario: Workbook import safety bounds
- **WHEN** a user selects a local `.csv`, `.xlsx`, or `.xls` file for statement import
- **THEN** file extension, magic bytes, archive entry count, uncompressed byte limits, and compression ratio are validated before workbook parsing runs.
