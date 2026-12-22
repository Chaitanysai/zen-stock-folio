# AGENTS.md — ZenFolio project rules

Project-specific rules for agents working in this repository. These are
deliberately narrow: they cover constraints that are specific to ZenFolio and
that a general-purpose agent would get wrong by default. They do **not** repeat
the setup steps in `README.md`, the architecture in
`docs/migration/architecture.md`, or any generic global instruction — read those
directly.

## 1. There is exactly one backend

Firebase Auth is the only authentication provider. Firestore is the only
portfolio/profile store. Cloudflare Pages Functions in `functions/` serve
`/api/*`. The `api/` directory is a frozen Vercel rollback path, not a live
backend.

Do not add a second provider, a fallback provider, or a runtime switch between
them. Missing Firebase configuration is meant to fail the build rather than
silently fall back.

## 2. `functions/api/` is production runtime — not a scratch area

This code serves live traffic. Before changing anything under `functions/api/`,
understand the existing contract for the endpoint, keep changes narrow, and
preserve the response shape. Do not change Firebase rules, Cloudflare Pages
configuration, or KV bindings as a side effect of an unrelated task.

KV binding is `PRICE_CACHE` with key shape `hist:{INDEX}:{YYYY-MM}`. Preserve that
shape; existing cached entries depend on it.

## 3. Never put a server credential behind a `VITE_` prefix

Every `VITE_`-prefixed value is compiled into the browser bundle and is public.
Server-only secrets belong in Cloudflare Functions secrets (see
`.dev.vars.example`), never in a `VITE_` variable. Never print, copy, commit, or
paste API keys, tokens, or `.env` contents anywhere.

## 4. Market data correctness beats a clean-looking result

Financial figures here drive real decisions. When verifying index or price data,
check the real source and its date coverage, and state the coverage you actually
measured. Do not silently "fix" an anomaly to make a report look tidier —
disclose it instead. An API result is not authoritative just because a server
returned it.

## 5. Firebase emulators, not production, for tests

Rules and migration tests run against the emulators (auth `9099`, Firestore
`8080`). Never point a test or a MCP/tooling integration at production Firebase.
The default project in `.firebaserc` is production and there is no dev/staging
alias, so an unpinned tool resolves to production — check before running
anything write-capable.

## 6. Follow the OpenSpec workflow for large changes

A large change is a new feature or subsystem, a change spanning roughly three or
more files, a new or changed API/data schema, a new dependency, or anything
needing a design decision. For those: write a proposal under
`openspec/changes/<name>/` and **wait for explicit approval before
implementing**. Implement from `tasks.md`, then archive only when the work is
complete and reviewed. Do not archive a pending change to tidy up.

Small one-file fixes and quick questions do not need a spec.

## 7. Preserve dev-only entry points and their gating

Dev-only harnesses (for example `src/pages/MarketCalendarQa.tsx`) must stay
strictly `import.meta.env.DEV`-gated. Gate the **import**, not just the render:
a `<Route>`-only guard still leaves the `lazy()` call statically analysable, and
Rollup will emit the chunk into the production bundle. Verify by searching real
build output for the chunk name.

## 8. Do not commit, push, merge, or deploy without being asked

Work in an isolated worktree, keep changes small and reversible, and leave
version control and deployment actions to the repository owner. Do not rewrite
history or force-push.

## 9. Report what you verified, not what you configured

A configuration entry existing is not evidence that something works. Confirm the
artifact actually starts, connects, or produces the expected result, and say
plainly when a check was skipped or a result was uncertain.
