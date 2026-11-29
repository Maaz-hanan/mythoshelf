# Decisions

Status: **D1–D5 RESOLVED on 2026-11-27: the owner accepted all recommendations.** A1–A12 are accepted defaults.

| ID | Resolution |
|---|---|
| D1 | **Docker Compose** for PostgreSQL (+ Mailpit). Docker 28 is installed on the owner's Mac; Docker Desktop must be running. |
| D2 | **No per-media visibility flag.** Media is public only inside a PUBLIC collection (limited fields) or via a share link. |
| D3 | A PUBLIC collection of a PRIVATE profile is viewable/discoverable; owner shown as "a private user". |
| D4 | "Categories" = optional `customTypeLabel` on `OTHER` entries now; full custom-type table later. |
| D5 | Shared **`packages/contracts`** package (Zod schemas, enums, types) used by API and web. |

The original proposals are kept below for reference.

Two kinds of decisions:

- **Needs your answer (D1–D5):** the PRD is ambiguous or the answer depends on your machine. Each has a recommendation; replying "go with your recommendations" is a valid answer.
- **Defaults (A1–A12):** reasonable choices I will make unless you object.

---

## Needs your answer

### D1. How do you want to run PostgreSQL locally?

| Option | Pros | Cons |
|---|---|---|
| **A. Docker Compose** (recommended) | One command to start/stop; identical on every machine; easy throwaway test DB; can also run Mailpit (fake inbox for password-reset emails) | Requires Docker Desktop (or OrbStack/Colima) installed |
| B. Homebrew `postgresql@16` | No Docker; runs natively | Manual DB/user creation; version drift; harder to reset |

Run `bash scripts/check-env.sh` and tell me which you have. If neither, I recommend A.

### D2. How does an individual media entry become public?

The PRD gives `Media` no visibility field, yet says users can share individual entries and that Discover shows "recently added public titles".

**Recommendation:** media has **no visibility flag**. It is exposed only two ways:

1. **Inside a PUBLIC collection**, as a limited projection (title, type, poster, genres, year by default).
2. **Through a share link** (random token, revocable, optional expiry), where the owner picks extra fields to reveal (rating, notes, progress, source link, key moments, soundtracks).

"Public titles" in Discover/search then means "titles inside public collections". This keeps the private-by-default principle simple: a title can't be public by accident, because there is nothing to toggle.

Alternative: add `Media.visibility` (PRIVATE/PUBLIC). Simpler to explain, but one forgotten toggle leaks a title, and it needs a second set of field rules.

### D3. Public collection owned by a private profile

The PRD says collection visibility is independent of profile visibility. So what if a user has a **private profile** but a **PUBLIC collection**?

**Recommendation:**

- The collection is reachable by its direct URL (`/c/:id`, random UUID) and appears in Discover/search. The owner is shown as "a private user" with no profile link.
- Followers/following lists, public stats and the profile page itself stay hidden.

Alternative: a public collection requires a public profile (simpler, but couples the two settings, which the PRD says should be independent).

### D4. What are "custom categories"?

PRD §21 says users can "create custom categories, genres and tags". Genres and tags are clear; "categories" is not defined anywhere else (Master Prompt Stage 2 says "custom categories where supported").

**Recommendation:** interpret categories as **custom media types**. MVP: the enum stays `MOVIE | TV_SHOW | ANIME | MANGA | MANHWA | OTHER`, and `OTHER` entries get an optional free-text `customTypeLabel` (e.g. "Documentary", "Web series", "Light novel"). A real per-user `CustomMediaType` table can come later without breaking this.

Alternative: build the full custom-type table now (more work: per-type field rules, filters, labels).

### D5. Shared `packages/contracts` for Zod schemas?

Where do the request/response types live?

- **A. (recommended)** A tiny workspace package `packages/contracts`: enums + Zod schemas + inferred TS types, imported by both API and web. One source of truth, so the frontend and backend can't drift apart (Master Prompt §7: "maintain consistency between frontend and backend").
- B. Separate copies in `apps/api` and `apps/web`. Zero extra setup, but drift is easy.

Cost of A: a little extra build config in Stage 0 (I will handle it and explain it).

---

## Defaults (assumed accepted unless you object)

| ID | Decision | Why |
|---|---|---|
| A1 | **npm workspaces monorepo**: `apps/api`, `apps/web` (+ `packages/contracts` if D5=A) | One repo, one `npm install`, no extra tooling (no Turborepo/Nx) |
| A2 | **Express + Prisma + Zod** per PRD; feature **modules** (`routes`, `service`, `schemas`, `serializers` together) instead of top-level `services/` and `validators/` folders | Keeps one feature's code in one place; avoids monolithic route files |
| A3 | **Server-side sessions stored in PostgreSQL** (not JWT). Random 256-bit token in an HttpOnly cookie; only its SHA-256 hash is stored | Instant revocation/logout, nothing sensitive in the browser, no new infrastructure (no Redis) |
| A4 | **Passwords: argon2id** (`argon2` package) | Current best-practice password hash |
| A5 | **CSRF:** `SameSite=Lax` cookie + `Origin` header check on all unsafe methods + per-session CSRF token in an `X-CSRF-Token` header | Defence in depth for cookie auth (PRD §17) |
| A6 | **Dev topology:** Vite proxies `/api` to the API, so browser and API are same-origin in dev. Production assumes same site (e.g. `app.example.com` + `api.example.com` or one domain) | Avoids third-party-cookie problems |
| A7 | **Uploads:** signed direct-to-Cloudinary upload. Backend issues a short-lived signature restricted to a per-user folder and allowed formats; after upload, the backend verifies the asset via Cloudinary's API before saving it on a record | Matches the PRD's "secure backend-controlled workflow"; no file bytes through our server, secrets stay on the backend |
| A8 | **IDs:** random UUIDs for all primary keys; share tokens are separate 256-bit random values (hash stored) | Never use sequential IDs as access tokens (Master Prompt §5) |
| A9 | **Pagination:** `page` + `pageSize` (max 50) with total count and a deterministic tiebreaker (`id`) | Simple, consistent, easy for UI paging |
| A10 | **Tests:** Vitest + Supertest (API, separate test DB), Vitest + React Testing Library + MSW (web), Playwright (E2E) | Same runner for API and web, minimal tooling |
| A11 | **Rate limiting:** in-memory `express-rate-limit` for now; Redis only if we ever run multiple API instances | PRD: no Redis without a clear use case |
| A12 | **Email:** dev uses Mailpit (if D1=Docker) or console logging; production provider chosen at Stage 8 | Password reset/verification can be built and tested without a paid provider |

### Smaller modelling choices (documented in DATABASE_SCHEMA.md)

- One `IN_PROGRESS` status; the UI label becomes "Currently Watching" / "Currently Reading" from the media type (PRD §3.3 says labels adapt).
- `MediaProgress` keeps the **previous** season/episode/chapter, so a user can undo a mistaken update ("preserve the previous progress value").
- Movies get an optional `watchedPercent` for "optional viewing completion".
- `Share` uses two nullable FKs (`mediaId`, `collectionId`) plus a CHECK instead of a polymorphic `resourceId`, so the database guarantees a share can't point at a deleted/nonexistent row.
- `CollectionItem` carries `userId` with composite foreign keys, so the **database itself** refuses to put user A's media into user B's collection.
- `ActivityEvent` is private to its owner (feeds the dashboard); Discover never reads it.

---

## Stage 1 decisions (owner approved "go with your recommendations" on 2026-11-28)

| ID | Decision |
|---|---|
| S1 | Email verification is **non-blocking**: banner + resend; nothing gated in Stage 1. Revisit gating public sharing at Stage 7 |
| S2 | Sessions last **30 days absolute** (not extended on use); `lastSeenAt` refreshed at most every 5 min |
| S3 | Passwords: 10-128 chars, no composition rules, reject common list / own email or username / one repeated character |
| S4 | Usernames: trimmed + lowercased, `^[a-z0-9_]{3,30}$`, reserved list in `packages/contracts/src/auth.ts`; changing a username is allowed |
| S5 | `UserPreference` table and endpoints exist from Stage 1, but each setting appears in the UI only when it does something (`showPosters` Stage 3, library view Stage 2, `profileVisibility` toggle Stage 7) |
| S6 | App shell nav lists only pages that exist (Home, Profile, Settings); `/` shows a welcome message + the health card, no fake stats |
| S7 | Stage 1 is delivered as three zips: 07 auth core (API), 08 recovery + account (API), 09 web |
| S9 | Zip 08: reset and verification links are single-use, newest-only; reset revokes all sessions; password change keeps the current session; wrong current password is a 400 (not 401); email change deferred |
| S8 | Missing `Origin` on unsafe methods is refused; new error code `INVALID_TOKEN`; login limiter keyed by (IP, email); weak argon2 cost only in tests; no email change flow yet; `trust proxy` deferred to Stage 8 |

### Stage 1 web decisions (zip 09, agent choices within S1-S9; no PRD change)

| ID | Decision |
|---|---|
| S10 | **Session in the browser:** the session cookie is HttpOnly (JavaScript never sees it); the CSRF token lives in memory only (never `localStorage`) and is re-fetched from `GET /auth/me` after a reload. The session is cached in TanStack Query under `["session","me"]`; `null` data means logged out |
| S11 | **Any 401 outside the login/register/me calls means the session ended:** the client clears the cached session and every other cached query, and the route guard sends the user to `/login` (remembering the page in `state.from`; only in-app paths are followed) |
| S12 | **Email verification link needs a button click** ("Confirm my email"): the page never spends the one-time token on load (mail scanners pre-open links; React StrictMode runs effects twice in development) |
| S13 | Forgot-password always shows the same "If an account exists..." message; field-level server errors are shown under the field, everything else in one alert above the form |
| S14 | Forms use React Hook Form 7 + `zodResolver` over the shared field schemas from `@mythoshelf/contracts`; the browser check is a convenience, the server is the authority |

## Decision log

| Date | Decision | Result |
|---|---|---|
| 2026-11-27 | D1–D5 raised | Resolved: owner chose all recommendations |
| 2026-11-27 | A1–A12 proposed | Accepted (no objections) |
| 2026-11-27 | `npm audit` high findings traced to `effect` (via prisma → @prisma/config). Rejected `npm audit fix --force` (downgrades Prisma to 6). Applied `overrides.effect = ^3.22.1`; aligned `@types/node` to 22 | Applied; see DEPENDENCIES.md |
| 2026-11-27 | Frontend choices for Stage 0B: React Router **data mode**, Tailwind **v4** (Vite plugin, `@theme` tokens), TanStack Query, Motion, MSW for test network mocking; toast + jsx-a11y deferred | Applied; see IMPLEMENTATION_PLAN 0B |
| 2026-11-28 | Installed MSW resolved to **3.0.8** (newer than the author assumed): test setup changed `onUnhandledRequest` → `onUnhandledFrame`; the web install's first command had to be re-run (lockfile did not know the new workspace) | Applied; recorded in DEPENDENCIES.md |
| 2026-11-28 | Stage 1 decisions S1-S8 approved by owner | Applied from zip 07 |
| 2026-11-29 | S9 (zip 08) and S10-S14 (zip 09) recorded; the owner reported zips 07 and 08 green (no output pasted) | Applied |
| 2026-11-27 | Prisma pinned to **major 7** (Prisma 8 now exists; 7 is still supported and documented, driver adapter required) | Accepted by agent; revisit before Stage 8 |
