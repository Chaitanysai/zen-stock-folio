## ADDED Requirements

### Requirement: Evidence-backed disposal parity
The application SHALL derive all position consumers from canonicalProjection.project and preserve immutable broker evidence, closed history and uncertainty.

#### Scenario: Audited Groww disposal
- **WHEN** the evidenced 28 October 2026 JPL purchase of eight at ₹1,391 and full 9 November exit at ₹1,410.50 are imported, replayed and reloaded
- **THEN** dashboard, reconciled export and assistant agree on zero remaining for that lot and ₹156 realised exactly once, with historical evidence retained

#### Scenario: Partial or uncertain disposal
- **WHEN** linked slices, duplicate statements, superseded evidence, VOID rows or ambiguous matches occur
- **THEN** only valid distinct linked disposals reduce the original quantity, genuine residuals remain visible and ambiguous records stay quarantined

### Requirement: Trustworthy session reporting
The dashboard SHALL distinguish current trading activity from a dated completed session and explain missing inputs.

#### Scenario: Market closed
- **WHEN** the exchange is closed
- **THEN** identify closure and the latest verified completed trading date or disclose calendar uncertainty without treating a prior close as today's move

#### Scenario: Ineligible inputs
- **WHEN** open-session quotes are stale, the provider fails or reference history is missing
- **THEN** explain the specific known reason, exclude unreliable inputs, identify partial coverage and show unavailable when nothing qualifies

#### Scenario: Verified historical session
- **WHEN** sufficient dated prices, positions, activity and conversions exist
- **THEN** show a distinct completed-session result with its date and coverage, never substituting current marks or stale quotes

### Requirement: Dashboard readability
The dashboard SHALL preserve its structure and use shared typography tokens with legible tabular financial figures.

#### Scenario: Responsive holdings
- **WHEN** viewed in light and dark themes at 1440, 1280, 1024 and 390 px
- **THEN** holdings retain consistent padding, row heights, header separation, asset hierarchy, aligned right-justified numeric columns, uniform gains and losses, distinct selection, hover and keyboard focus, without clipping or avoidable wrapping
