# V2 dashboard restoration

Status: **proposed, awaiting owner approval**. No source has changed.

## Why

The release commit `b37a98a` replaced the application tree with the accepted C2 build. That removed working features from the earlier production lineage. It also left four financial defects that the owner sees on the live dashboard: duplicate holdings, closed positions shown as active, Today's P&L permanently "Unavailable", and Dashboard and Holdings figures that don't reconcile. See `design.md` for the root-cause matrix (F-01 to F-12) with file and line evidence.

## Owner decisions (23 Dec 2026)

1. **Today's P&L basis.** Accept delayed quotes against the previous close when the exchange timestamp falls in the current session. Label the tile "Delayed · as of HH:MM". Stale, cached-from-earlier-session, untimed and closed-session quotes stay excluded and disclosed. This amends the Phase 6A `currentQuote` realtime-only gate for this one figure only. Alerts keep the realtime gate.
2. **Netting and imports.** Authorized. A position is active when its netted remaining quantity is above zero. Imports merge by statement key instead of appending. Applied when reading and importing. Stored records are not rewritten.
3. **Broker backend.** Restore `functions/api/brokers/**` (Zerodha, Groww, Upstox) alongside the existing INDmoney sync.
4. **Destinations.** Restore Brokers and Market Calendar, giving 15 destinations.
5. **Full historical restoration** (owner direction, 23 Dec). Restore the useful functionality of the earlier application inside the C2 visual system, not the old interface. `parity.md` inventories 28 features (H-01 to H-28), each with its source commit, dependencies, safety, location and acceptance criteria. Recommended: restore H-01 to H-25. Leave out the festival animations, the three.js landing page and the count-up number effects (H-26 to H-28) for the reasons given there.

## What changes

- **A. Financial integrity:** canonical position key, buy/sell netting, duplicate-safe import, one valuation path for Dashboard and Holdings, Today's P&L basis and disclosure.
- **B. Dashboard:** remove the F&O panel (Trades keeps F&O). Restore real per-holding daily-close bar charts from `/api/candles`. Delete the unused synthetic `StockLineChartWidget` and `buildTrendSeries`. Give allocation charts dedicated categorical colours.
- **C. Controls:** accent picker restored on the C2 tokens. Theme toggle reachable on mobile. Broker statement import (Groww, Zerodha) kept separate from live sync. Brokers destination with explicit connected, disconnected, unsupported and unavailable states.
- **D. Design consistency:** wire the existing unused spacing tokens through one tile/card primitive, add type-role tokens and a gold token, and apply the Mintora spacing principles across all 15 destinations without changing the C2 identity.
- **E. Motion and responsiveness:** tokenised durations within the documented ranges, reduced-motion fallbacks, and checks at 1920/1440/1024/390/320 px and genuine 200% zoom.

## Risks the owner should know

- **Missing API security headers (found during the inventory).** The release deleted `functions/_middleware.ts`. `/api/*` responses currently carry no security headers, because `public/_headers` covers only static assets. This affects production today, independently of this proposal. Restoring the middleware (H-23) is a prerequisite for every restored Functions route.

- **Production runtime.** Restoring the broker routes puts new production code under `functions/api/`. The code is older than the invitation-only auth change (`448cce8`), so every route must be moved to the current auth guard before it can ship. Without a sandbox credential nothing can be verified live. Each broker needs `BROKER_CREDENTIALS_KEYS`, `BROKER_CREDENTIALS_ACTIVE_KEY_VERSION`, `BROKER_PUBLIC_ORIGIN`, a per-broker `BROKER_*_ENABLED` flag and the `BROKER_STORE` KV binding, which is still declared in `wrangler.toml`. Until those are set, each broker reports "Unavailable on this deployment" (`setup_required`). Licensing is unchanged: Zerodha Kite Connect and the Groww and Upstox APIs need the owner's own registered app. Nothing bypasses that.
- **Market Calendar.** It needs the deleted `functions/api/index-history` endpoint, which writes KV keys `hist:{INDEX}:{YYYY-MM}`. The key shape is preserved exactly. History coverage depends on Yahoo, which already has an owner-accepted residual risk (`d884a58`). The calendar must show the coverage it actually measured, never a filled-in gap.
- **Existing data.** Stored HEROMOTORS and JPL rows were not inspected, because production Firestore is off-limits. If the real cause is a BSE/NSE pair or a mistyped ticker (HEROMOTORS vs HEROMOTOCO), netting will surface it as two positions with a visible note rather than silently merging different instruments.
- **Scale.** About 9,000 lines exist in the pre-release tree for these modules. They are ported and reconciled with Phase 6A/7B rules (currency gates, unknown denomination, exchange-time freshness), not copied back wholesale.

## Out of scope

Deployment, push, merge, commit, credential changes, Firestore rules, rewriting stored records, new dependencies, and changes to F&O direction/cost logic from Phase 6A.1.

## Rollback

All work stays uncommitted in this worktree. Discarding the working-tree changes restores `d884a58`.
