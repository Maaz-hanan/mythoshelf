# Dependencies, versions and security policy

> **Source of truth for installed versions.** Read this before suggesting any package, API or config option. Do **not** assume versions that are not listed here. If something is missing, ask the owner to run `npm ls --depth=0 -ws` and `npm ls --depth=0`.

Recorded 2026-11-27 from the owner's machine (output of `npm ls --depth=0 -ws` and `npm ls --depth=0`). Versions are what npm resolved; `package-lock.json` pins them exactly.

## Runtime

| Tool | Version | Note |
|---|---|---|
| Node.js | v22.19.0 | `.nvmrc` = 22. Code must run on Node 22 |
| npm | 10.9.3 | npm 12 exists; not required |
| PostgreSQL | 16 (Docker image `postgres:16-alpine`) | |
| Docker / Compose | 28.4.0 / v2.39.4 | |

## `apps/api` (`@mythoshelf/api`): installed

| Package | Version | Kind |
|---|---|---|
| express | 5.3.0 | dependency |
| cors | 2.8.6 | dependency |
| helmet | 8.3.0 | dependency |
| express-rate-limit | 8.7.5 | dependency |
| pino | 10.4.0 | dependency |
| zod | 4.6.7 | dependency |
| dotenv | 18.0.10 | dependency |
| pg | 8.23.1 | dependency |
| @prisma/client | 7.10.1 | dependency |
| @prisma/adapter-pg | 7.10.1 | dependency |
| @mythoshelf/contracts | workspace link (`*`) | dependency |
| prisma (CLI) | 7.10.1 | dev |
| tsx | 4.23.15 | dev |
| vitest | 5.1.2 | dev |
| supertest | 7.3.2 | dev |
| pino-pretty | 13.2.0 | dev |
| @types/express | 5.0.6 | dev |
| @types/cors | 2.8.19 | dev |
| @types/pg | 8.23.1 | dev |
| @types/supertest | 7.2.1 | dev |
| @types/node | 22.20.7 (aligned to runtime Node 22, confirmed in owner's output) | dev |

## `packages/contracts`: installed

zod 4.6.7.

## Repo root dev tools

| Package | Version |
|---|---|
| typescript | 6.0.3 |
| eslint | 10.15.0 |
| @eslint/js | 10.0.1 |
| typescript-eslint | 8.74.0 |
| eslint-config-prettier | 10.1.9 |
| prettier | 3.10.1 |
| eslint-plugin-react-hooks | 7.1.1 (from the lockfile in the handoff bundle) |

TypeScript 6 note: every `tsconfig.json` lists its `types` explicitly (`["node"]`, `["vite/client", "node"]`); never rely on automatic inclusion of `@types/*`.

## Not installed yet (do not assume anything about them)

Playwright, Cloudinary SDK. (React Hook Form and its resolver are added in Stage 1 zip 09, below; the toast is a small custom component, no library.) Their versions will be chosen and recorded when each stage installs them.

## Added for Stage 1 (zip 07): versions to be recorded after the owner installs

| Package | Workspace | Why | Docs read |
|---|---|---|---|
| argon2 | api | argon2id password hashing (README: default algorithm argon2id, Node >= 22, prebuilt binaries incl. macOS ARM64) | node-argon2 README on GitHub; the wiki with option defaults was not read, so cost parameters are set explicitly in code |
| cookie-parser | api | fills `req.cookies` (Express 5 does not) | expressjs.com middleware page; it does not state Express 5 compatibility, so the tests are the proof |
| @types/cookie-parser | api (dev) | types | same page |
| nodemailer | api | SMTP client for verification/reset emails (Mailpit in dev). Zip 08 | nodemailer.com SMTP page: `createTransport({ host, port, secure })`, `secure:false` upgrades via STARTTLS when offered. The page does not say whether the package ships types |
| @types/nodemailer | api (dev) | hedge for types, since the docs read did not settle it. Remove if `npm ls` shows nodemailer ships its own | jsdocs.io listing (typed `createTransport`, `SendMailOptions`) |

Observed in the owner's bundle on 2026-11-28 (from `package-lock.json`): eslint-plugin-react-hooks **7.1.1**, express 5.3.0, express-rate-limit 8.x (`ipKeyGenerator` is exported and used for IP-based keys).

### Added for Stage 1 (zip 09), web: versions to be recorded after the owner installs

| Package | Workspace | Why | Docs read |
|---|---|---|---|
| react-hook-form (**v7**, pinned with `@7`) | web | form state, validation errors, submit handling. v8 is still beta, so we use the stable major | react-hook-form.com get-started page |
| @hookform/resolvers (**v5**, pinned with `@5`) | web | `zodResolver` connects our shared Zod schemas to the forms | package README (5.5.7) |

Not verified against these docs: that the v5 resolver's typings accept every Zod 4 construct we use (`.pipe`, `.refine`, `.trim()`); `npm run typecheck` is the proof.

## `apps/web` (`@mythoshelf/web`): installed in Stage 0B

Versions recorded 2026-11-28 from the owner's `npm ls --depth=0 -w @mythoshelf/web`.

| Package | Version | Kind | Purpose |
|---|---|---|---|
| react, react-dom | 19.3.1 | dependency | UI library |
| react-router | 7.18.7 | dependency | routing. Data mode: `createBrowserRouter` from `react-router`, `RouterProvider` from `react-router/dom` (tests use `createMemoryRouter`) |
| @tanstack/react-query | 5.108.4 | dependency | server-state caching/loading/error |
| motion | 14.14.0 | dependency | animation; import from `motion/react` |
| zod | 4.6.7 | dependency | validate API responses against `@mythoshelf/contracts` |
| @mythoshelf/contracts | workspace link | dependency | shared schemas/types |
| vite | 8.4.0 | dev | dev server + bundler (Rolldown-based; build tuning option is `build.rolldownOptions`) |
| @vitejs/plugin-react | 6.3.0 | dev | JSX transform / fast refresh |
| tailwindcss, @tailwindcss/vite | 4.3.5 | dev | styling (Tailwind v4: CSS-first `@theme`, no `tailwind.config.js`, no PostCSS) |
| @types/react | 19.3.3 | dev | types |
| @types/react-dom | 19.3.0 | dev | types |
| vitest | 5.1.2 | dev | test runner (same version as api) |
| jsdom | 29.1.1 | dev | fake browser for tests |
| @testing-library/react | 16.3.3 | dev | UI tests by role |
| @testing-library/jest-dom | 8.0.0 | dev | DOM matchers (`toBeInTheDocument`); imported via `@testing-library/jest-dom/vitest` |
| @testing-library/user-event | 14.6.13 | dev | simulated user input |
| msw | **3.0.8** | dev | fake the network in tests (`msw/node`) |

Root: `eslint-plugin-react-hooks` was installed in Stage 0B; its version is not recorded yet.

### Version facts that differ from older tutorials (do not "correct" these)

- **MSW 3:** the option is `server.listen({ onUnhandledFrame: "error" })`. `onUnhandledRequest` (MSW 1/2) is a type error. `http` and `HttpResponse` still import from `"msw"` and work in our tests; MSW 3 also exposes `msw/http`. Check the MSW docs before using any other MSW API; most blog posts describe v1/v2.
- **Vite 8:** bundling uses Rolldown. The build prints a "chunks larger than 500 kB" warning (one 567 kB JS file, 179 kB gzipped). It is a warning only. Fix later with route-level lazy loading (`React.lazy`) when there are several real routes; planned for Stage 8.
- **React 19:** `ref` is a normal prop for function components (no `forwardRef` needed).
- **Tailwind 4:** use `@import "tailwindcss"` and `@theme` in CSS; v3-style `@tailwind base` or `tailwind.config.js` do not apply.

## Rules for changing dependencies

1. **Never ship `package.json` / `package-lock.json` in a zip.** Give `npm install <pkg>` commands (they update both files correctly). For scripts use `npm pkg set scripts.<name>="..."`.
2. Install from the project root with `-w <workspace>` (e.g. `-w @mythoshelf/api`). Dev tools use `-D`.
3. Every added package needs a one-line justification in the stage's delivery notes. Fewer dependencies is better.
4. After any dependency change run: `npm test`, `npm run typecheck`, `npm run lint`.

## Why Prisma 7 (not 8)

Prisma 8 exists, but Prisma 7 is still supported, documented, and what this repo was built and verified with. Prisma 7 specifics (do not "fix" these back to older patterns): driver adapter is mandatory (`@prisma/adapter-pg`); connection URL lives in `apps/api/prisma.config.ts` (not in `schema.prisma`); generator is `prisma-client` with output `apps/api/src/generated/prisma` (git-ignored); the client does not auto-generate after `migrate dev`, so run `npm run db:generate -w @mythoshelf/api`. Revisit the Prisma major version before Stage 8.

## Security: `overrides` entry for `effect`

| | |
|---|---|
| Advisory | GHSA-7589-6fvf-x4pw (CVE-2026-121707): ReDoS in `Schema.TemplateLiteral` of the `effect` library, affects `effect <= 3.22.0`, **patched in 3.22.1**. Severity high |
| How it gets into our tree | `prisma` (CLI) → `@prisma/config` → `effect`. It is a *transitive* dependency: we never import it |
| Real exposure | Needs untrusted input to be decoded by an Effect schema with several string spans. Prisma uses it to load its configuration in its command-line tool; our API does not pass user input to it. Practical risk is very low, but we still keep `npm audit` clean |
| What `npm audit fix --force` offers | Downgrade to `prisma@6.12.0`. **Rejected**: it is a breaking major downgrade and would undo the Prisma 7 setup |
| Fix applied | Root `package.json`: `"overrides": { "effect": "^3.22.1" }` (created with `npm pkg set overrides.effect="^3.22.1"`). First `npm install` did **not** apply it because `package-lock.json` had `effect@3.20.0` pinned (`npm ls` showed "invalid ... overridden"). Fixed with `npm update effect`. **Verified 2026-11-28:** owner's `npm audit` output says `found 0 vulnerabilities` |
| When to remove | When a future `@prisma/config` itself depends on `effect >= 3.22.1`. Check with `npm ls effect`; then delete the override with `npm pkg delete overrides.effect` and re-run `npm audit` |

## Audit procedure (run at the end of every stage)

```bash
npm audit              # everything
npm audit --omit=dev   # what would ship to production
```

Triage: Is it a dev tool or shipped code? Is the vulnerable function reachable with untrusted input in our code? Is there a patched version? Prefer a targeted upgrade or `overrides`. Never run `npm audit fix --force` without reading what it will change. Record any accepted risk here.
