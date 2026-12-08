# Spec Delta

## Purpose

Defines the Broker Connections, INDmoney read-only sync workflow, and Health diagnostics UI with clear operational status, deliberate sensitive-action flows, and strict security preservation.

## ADDED Requirements

### Requirement: Status-first Broker integration surfaces
The system SHALL display supported broker providers (`Zerodha`, `Groww`, `Upstox`) and saved connections with crisp status indicators (`Connected`, `Syncing`, `Needs attention`, `Waiting for authorization`, `Not available`), timestamps, category counts, and actionable troubleshooting copy.

#### Scenario: Viewing broker readiness when credentials or KV storage are absent
- **WHEN** the server reports missing configuration or disabled providers
- **THEN** unavailable actions display explicit `Setup required` status and explanatory hints without silent failures or invented connection state

### Requirement: Deliberate handling of sensitive broker operations
The system SHALL separate destructive disconnect actions and credential entry/updates behind clear dialogs and confirmation checks while keeping all credentials server-encrypted and never echoing tokens or upstream secrets.

#### Scenario: Disconnecting or reauthorizing a broker connection
- **WHEN** a user chooses Disconnect or Update credentials on a broker connection
- **THEN** an accessible confirmation dialog clarifies impact before executing, disables duplicate triggers while requests are pending, and preserves error sanitization

### Requirement: Unified INDmoney sync preview and Integration Health panel
The system SHALL style the INDmoney read-only link/preview/apply card and the `/api/health` Integration Health diagnostics view with the shared surface, badge, and monospace metadata hierarchy without altering backend endpoints.

#### Scenario: Previewing INDmoney sync diffs and running health diagnostics
- **WHEN** a user previews INDmoney holdings changes or opens Data & Integrations Health
- **THEN** open/closed diffs, conflict notices, and integration statuses render in crisp enterprise rows with explicit empty-confirmation safeguards intact
