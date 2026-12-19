# ZF-002 update

The local-only Vite v2 mode uses a demo identity. SDK adapters connect to Auth 9099 and Firestore 8188. Vite 5197 forwards /api to the restricted bridge on 8789 and a local Miniflare Worker with PRICE_CACHE. See LOCAL_DEVELOPMENT.md.

## Historical ZF-001 record

# Existing application
Windows, Node 24.22.3, npm 11.19.1. package-lock.json resolves React 18.3.1, Router 6.30.3, TypeScript 5.8.3, Vite 5.4.21 and Firebase 13.1.0. A Bun lockfile is also present.

src/main.tsx loads App.tsx. Routes include /, /login, /signup and a catch-all. Pages and components use hooks and contexts. AuthContext and the Firebase adapter handle identity. usePortfolioSync coordinates browser snapshots and Firestore. src/lib/portfolio contains FIFO, valuation and other financial logic.

Cloudflare Pages Functions under functions/api handle quotes, candles, search, FX, news, AI, broker operations and telemetry. The original binds PRICE_CACHE KV. Provider settings include Upstox, INDstocks, Finnhub, News API, Groq and OpenRouter. No active Supabase backend identified. Historical migration materials are not runtime instructions.

Original npm scripts use Vite dev/build/preview, ESLint and Vitest. Vite originally listens on 8080 and proxies /api to port 3000 by default. Firestore emulator also normally uses 8080. V2 reserves 5197 and removes proxying.
