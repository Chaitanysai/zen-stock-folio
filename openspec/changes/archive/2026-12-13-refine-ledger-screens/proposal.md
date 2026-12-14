## Why
The approved overview and homepage establish a visual standard that the remaining workspaces need to share. The requested short links do not currently resolve to the existing dashboard sections.

## What Changes
- Keep Dashboard as a regression baseline. Refine Portfolio, Trades, Watchlist, Journal, Charts (Markets) and AI Insights with existing components and tokens.
- Support six short links through history-replacing redirects to the existing dashboard URLs. Preserve every destination and navigation entry.
- Improve the existing symbol search, keyboard focus and chart/holding layout. Use supported data only.
- Capture and inspect 42 route, size and theme combinations. Verify navigation and both motion preferences.

## Capabilities
### New Capabilities
- `ledger-screens`: Responsive dashboard section presentation, compatible short links, search and chart workspace.

### Modified Capabilities
None.

## Impact
React Router entry points, existing screens and UI controls, scoped CSS and local tests. No dependency, service, authentication, prompt, calculation, data or production configuration changes.
