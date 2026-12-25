## ADDED Requirements

### Requirement: Undated ambiguity
The application SHALL preserve originals and exclude uncertain openings from confirmed valuation while showing the reason in Holdings, All positions and raw exports.

#### Scenario: Undated Zerodha overlap
- **WHEN** an undated RELIANCE opening of ten at ₹100 marked at ₹120 has an unlinked sale of four in the same scope
- **THEN** neither six nor ten is confirmed and both rows remain available for review

#### Scenario: Independent purchases
- **WHEN** two unrelated undated purchases have equal economics
- **THEN** missing dates alone do not merge them or link them across brokers or accounts

### Requirement: Conserved quantities
Confirmed allocation SHALL be deterministic and idempotent and SHALL never exceed any sale or opening quantity in aggregate.

#### Scenario: Competing openings
- **WHEN** one unlinked sale of ten matches two distinct ten-share TWIN lots equally
- **THEN** both openings require review and neither is certified closed by the sale

#### Scenario: Reliable partial closure
- **WHEN** a verified parent links a sale of four to one opening of ten even without a purchase date
- **THEN** six remain active and four are closed exactly once

#### Scenario: Excess sales
- **WHEN** distinct linked sales total twelve against ten
- **THEN** the opening is flagged as over-closed without clamping or confirming a balance

### Requirement: Execution and parent integrity
The application SHALL distinguish valid corrections and duplicates from unresolved references and conflicts and preserve conflicting originals.

#### Scenario: Unverifiable lineage
- **WHEN** a supplied parent is missing, invalid, outside scope or conflicting
- **THEN** the issue identifies the reason and no affected uncertain balance is confirmed

#### Scenario: Conflicting sale identity
- **WHEN** seven and five share sales reuse one execution identity without reliable correction evidence
- **THEN** neither revision is selected automatically and no three-share remainder is confirmed

### Requirement: Consistent reporting
Dashboard, Holdings, Analytics, charts and exports SHALL use the same confirmed balances. CSV and XLSX SHALL distinguish original, effective, reliably closed and unresolved quantities, reconciliation status, inclusion and reasons.

#### Scenario: JPL partial opening
- **WHEN** ten shares marked at ₹120 have four confirmed sold
- **THEN** raw records retain ten with partial inclusion and both modes show six effective shares worth ₹720

#### Scenario: Ambiguous raw record
- **WHEN** the opening balance is unresolved
- **THEN** the raw record explains its exclusion and supplies no positive confirmed quantity or value

### Requirement: Accurate omission reasons
Charts SHALL distinguish missing basis, price, exchange rate, unresolved reconciliation, invalid lineage and unknown direction without inventing results.

#### Scenario: Known price and unknown basis
- **WHEN** a priced position lacks acquisition cost
- **THEN** the gain stays omitted and the explanation identifies missing cost
