# ZF-002 update

Local checks now pass for Auth, Firestore cross-account rejection, browser refresh and KV. Remaining high risks include direct operational scripts outside the harness and unverified production recovery. Medium limitations include version-sensitive tooling, CSP asset differences, an emulator banner obscuring mobile navigation and inherited lint failures.

## Historical ZF-001 record

# Risks
| Severity | Risk | Control and verification |
|---|---|---|
| Critical | Production Firebase or broker writes | Config omitted, Vite locked, no service calls initiated. Direct scripts remain unsafe outside that boundary. |
| High | Browser snapshots reused | Separate origin configured. Fresh profile and runtime separation still untested. |
| High | Incomplete recovery | Local legacy archive observed only. No verified Firestore backup. |
| High | Deployment from copied repository | No remote, workflows or live bindings copied. |
| Medium | Local dependency drift | Installed package metadata compared to lock. File provenance not independently authenticated. |
| Medium | Original process conflicts | No listener seen on checked ports during discovery. Process attribution unavailable. |

## ZF-005 | additional risks

- High - 007 and 031 mislabel or combine currencies. Engineering must reconcile native rows and aggregate units before integration.
- High - 015, 020 and 021 can imply false prices, signals or flat returns. QA must prove availability semantics and tick boundaries. Stale provider replay outstanding.
- High - 008, 012 and 028 can misstate activity and allocation. Owner must define scope and QA must validate denominators.
- Medium - missing original research and reference limit fidelity. Require input recovery or written waiver before final blueprint acceptance.
- Medium - inherited lint, blocked build, restricted assets and emulator overlay limit release inference. Keep release gate closed.

## ZF-005.1 | current assessment

Proposed release stops: 020 false stop-loss and 031 mixed-unit aggregation. Require regression evidence for stored unknowns, valid breaches, FX absence and converted totals before release. 007 affects speech as well as visible currency. 018 remains a functional risk pending scrolled hit testing. 022 recovery and 027 screen-reader output need isolated interaction checks. 019 is source corruption independent of font loading. Historical ID references follow the crosswalk.

## ZF-008 | Phase 8C production release register

- High (owner-accepted residual risk) - Core market data (equities, historical candles, FX, indices, search) is retrieved from undocumented Yahoo Finance endpoints. Yahoo's Terms of Service require express prior permission for automated collection and written permission for redistribution; no such permission has been obtained. The owner explicitly accepts this unresolved provider-terms risk for the private, invite-only initial release (owner, family and personally invited users), with a commitment to revisit. This is a risk acceptance only - it is NOT provider permission or confirmed licensing compliance. Conditions: keep access invitation-only, do not advertise as a licensed redistribution service, do not circumvent quotas or technical controls, preserve freshness checks and honest unavailable states, never fabricate prices. No paid market-data subscription is authorized.
- Control - Invitation-only access is enforced server-side: Firestore `invites/{lowercase email}` documents (`active: true`) gate every portfolio/profile/broker document via `firestore.rules`, and every `/api` route via the Functions `requireVerifiedIdentity` check (fail-closed, 403 `invitation_required`; revocation takes effect on the next request and immediately in rules). The owner manages invitations from the Firebase console. An uninvited identity may still be able to create a credential at the identity provider (Firebase Auth has no sign-up gate without Identity Platform blocking functions), but cannot read or write any application data or call any API, and the UI shows an Invitation required gate.
- Deferred providers remain inactive in production configuration: NewsAPI, Finnhub, OpenRouter, live broker synchronization (fail-closed `BROKER_DISABLED`), Upstox-backed live F&O prices, and the legacy `/api/prices` correction. Groq is the sole active AI provider.
