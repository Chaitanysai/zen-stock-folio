# Integration boundaries

| Integration | Normal activity and credentials | Local behavior |
|---|---|---|
| Firebase Auth and Firestore | Identity, profiles and snapshot reads/writes | Demo project only, local verified email and owner rules |
| Google OAuth | Popup and identity exchange | Disabled in v2 mode |
| Upstox | Token callback, quotes, search and candles using provider credentials | Callback, token operations and market requests disabled |
| INDstocks / INDmoney | Broker token validation, private connection storage, refresh and portfolio sync | No link, disconnect, synchronization or token persistence |
| Finnhub, Twelve Data, Yahoo | Market and FX lookups, some requiring provider keys | Disabled, including public upstream reads |
| News API, Groq, OpenRouter | News reads and AI requests carrying financial context | Disabled, no provider data or generated analysis |
| Google Fonts and Clearbit | Font and logo assets | Blocked by CSP, possible fallback fonts and icons |
| Cloudflare Pages and KV | Identity checks, diagnostic routes, historical cache, telemetry | Existing anonymous health rejection plus isolated KV probe only |

Refresh timers, tab changes, opening charts, AI, news, ticker entry and broker UI can trigger requests. No cron handler was identified in functions. No order placement was tested or authorized. Migration and live broker test scripts remain on disk and are outside the launcher. Production URLs in provider modules and test fixtures are not used as local endpoints.

Controls include fixed loopback SDK endpoints, exact demo project, rejected VITE_ overrides, Vite CSP, no upstream provider bindings, a restricted Worker with outbound fetch denial, and a browser request allowlist with DNS restrictions. The Chromium test context blocks service workers. These controls do not establish host-wide network isolation or cover arbitrary direct CLI usage.
