# Security and Privacy

> **Status:** design + risk register. Controls are listed as implemented (§9a) only when their stage shipped **with tests and was verified by the owner**. Everything not in §9a is still planned.

Core rule: **the backend independently enforces authentication, ownership, visibility, validation, upload limits and URL safety. Frontend checks are UX only.**

## 1. Authentication and sessions

| Control | Design |
|---|---|
| Password hashing | argon2id; never logged, never returned |
| Password policy | Min 10 characters, max 128; reject the most common passwords list |
| Session token | 32 random bytes (`crypto.randomBytes`), cookie `mythoshelf_sid`; DB stores `sha256(token)` only |
| Cookie flags | `HttpOnly`, `Secure` (production), `SameSite=Lax`, `Path=/`; no tokens in `localStorage` |
| Lifetime | Absolute expiry (30 days) + `lastSeenAt` tracking; revocable per session |
| Session fixation | New session on every login; all sessions revoked on password reset/change |
| Login errors | One generic message for unknown email and wrong password; equal work done in both cases (dummy hash) |
| Enumeration | `forgot-password` always returns `202`; registration conflicts are the only place existence is revealed (unavoidable for usernames) |
| Reset / verification tokens | 256-bit random, hashed at rest, single-use, short expiry |

## 2. CSRF and cross-origin

1. `SameSite=Lax` cookies.
2. `Origin` check on every unsafe method against an allow-list from env.
3. Authenticated unsafe requests require `X-CSRF-Token` equal to the session's token (constant-time compare).
4. CORS: explicit origin allow-list, `credentials: true`, no wildcard.

## 3. Authorisation

- Identity only from `req.auth` (verified session). Body/query/param never carry "acting user".
- Every private query is scoped by owner in the `where` clause. Non-owned → `404`.
- Child resources (moments, soundtracks, progress) resolve ownership through their parent media.
- `CollectionItem` composite FKs make cross-user membership impossible at the DB level.
- Public routes use dedicated `toPublic*` serializers with allow-lists; queries filter `visibility = PUBLIC`.
- Private profile → `404` on public profile/followers/following endpoints.

## 4. Input validation

- Zod on every `params`, `query` and `body`. Unknown keys rejected or stripped (strict by default for queries).
- Body size limit (e.g. 100 KB JSON).
- Field length limits on all strings.
- **URL safety** (`sourceUrl`, soundtrack `externalUrl`): parse with `URL`; allow only `https:` (and `http:`, flagged as insecure in UI); reject `javascript:`, `data:`, `file:`, `vbscript:`, `blob:` and any other scheme; reject embedded credentials; max 2048 chars; normalise before storing. The server never fetches user-supplied URLs (no SSRF surface).
- Links render with `target="_blank" rel="noopener noreferrer"`, and the actual destination host is displayed. No redirect service, no silent rewriting.

## 5. Injection and XSS

- Prisma parameterises all queries. Raw SQL is limited to migrations and the search index; any `$queryRaw` must use tagged-template parameters.
- React escapes output. **`dangerouslySetInnerHTML` is banned** (lint rule). Notes and descriptions are plain text, rendered with preserved line breaks.
- Security headers via helmet: CSP (default-src 'self'; img-src includes the Cloudinary host; no inline scripts), `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS in production, `frame-ancestors 'none'`.
- Share pages: `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`.

## 6. Uploads

- Signed uploads scoped to `mythoshelf/<env>/users/<userId>/…`; signature short-lived; restricted formats and size (Cloudinary preset + re-check on confirm).
- On attach, the API verifies via Cloudinary Admin API: asset exists, is an image, path starts with the caller's folder, size/format allowed. This blocks attaching another user's asset or arbitrary URLs.
- Only the Cloudinary cloud name's host is allowed in stored image URLs and in CSP.
- Replace/remove/delete → asset deletion with retry queue (`PendingAssetDeletion`).
- Secrets only in server env; the frontend gets cloud name + API key + signature, never the secret.

## 7. Abuse and availability

| Control | Detail |
|---|---|
| Rate limits | Global per IP; strict buckets for login, register, forgot/reset, upload-signature, follow/like actions |
| Pagination caps | `pageSize ≤ 50`; bounded repeatable filter params |
| Concurrency | Transactions for reorder, account deletion, status+progress updates; unique constraints for likes/bookmarks/follows to make double-clicks and races safe |
| Logging | pino with redaction of cookies, auth headers, passwords, tokens; request ids; no request bodies |
| Errors | Centralised handler; no stack traces/SQL in responses |
| Dependencies | `npm audit` in CI; lockfile committed; minimal dependencies |
| Secrets | `.env` git-ignored; `.env.example` has placeholders only; env parsed and validated at startup (fail fast) |

## 8. Privacy

- Private by default for profile, collections, media; no per-field leaks.
- No private activity in Discover; `ActivityEvent` is owner-only.
- Share links reveal only chosen fields; revocation is immediate; expiry honoured; token shown once.
- Account deletion removes all user-owned data and assets (DATABASE_SCHEMA §5).
- Analytics are first-party and derived from the user's own data; no third-party trackers.

## 9. Risk register (from Master Prompt §12) and planned tests

| # | Risk | Mitigation | Test (stage) |
|---|---|---|---|
| 1 | User reads/edits another user's media ID | Owner-scoped queries → 404 | Integration: user B → A's media GET/PATCH/DELETE all 404 (2) |
| 2 | Adds another user's media to own collection | Composite FK + service check | Integration + DB-level test (5) |
| 3 | Updates a collection they don't own | Owner-scoped | Integration (5) |
| 4 | Follows self | Service check + DB CHECK | Integration (7) |
| 5 | Repeated likes/bookmarks | Unique constraint → idempotent/409 | Integration, concurrent requests (7) |
| 6 | Expired share token | `expiresAt` check → 410 | Integration (7) |
| 7 | Revoked share token | `revokedAt` check → 404 | Integration + E2E (7, 8) |
| 8 | Private profile via public endpoint | 404 + allow-list serializers | Integration (7) |
| 9 | Unsupported/oversized upload | Preset + confirm-step verification | Unit/integration with mocked Cloudinary (3) |
| 10 | Malicious URL (`javascript:` etc.) | URL validator | Unit table-driven (2) |
| 11 | Invalid progress fields for type | Zod per-type rules → 400 | Unit + integration (4) |
| 12 | Delete media in collections | Cascade items, keep collection | Integration (2/5) |
| 13 | Session theft via XSS | HttpOnly cookie, CSP, no raw HTML | Header tests; lint rule (1, 8) |
| 14 | CSRF on state change | Origin + token | Integration: missing/invalid token → 403 (1) |
| 15 | Credential stuffing | Rate limits, generic errors | Integration (1) |
| 16 | Private collection exposed via discovery/search | `visibility` filter in every public query | Integration, including search (7) |

## 9a. Implemented controls

Implemented and verified in **Stage 0A** (tests in `apps/api/tests`):

| Control | Where |
|---|---|
| Secure HTTP headers (helmet), `X-Powered-By` removed | `src/app.ts`, `health.test.ts` |
| CORS allow-list from env (`WEB_ORIGIN`), credentials enabled | `src/app.ts` |
| Global per-IP rate limit (300 / 15 min; off in tests) | `src/middleware/rateLimit.ts` |
| JSON body size limit (100 KB) → `413` | `src/app.ts`, `errors.test.ts` |
| Centralised error handler; unknown errors hide internals | `src/middleware/errorHandler.ts`, `errors.test.ts` |
| Request id on every request/response/log line | `src/middleware/requestContext.ts` |
| Structured logging with secret redaction; query strings not logged | `src/config/logger.ts` |
| Fail-fast environment validation | `src/config/env.ts`, `env.test.ts` |
| Test database guard (tests refuse to run against a non-test DB) | `tests/globalSetup.ts` |
| Dependency audit triage and `overrides` for `effect`; `npm audit` = 0 vulnerabilities (verified 2026-11-28) | `docs/DEPENDENCIES.md` |
| Frontend lint rule banning `dangerouslySetInnerHTML` (no raw HTML injection); lint passes | `eslint.config.mjs` (`apps/web/**`) |
| Frontend validates every API response against the shared Zod contract and never shows raw server/SQL errors (one `ApiError` shape) | `apps/web/src/api/client.ts`, `client.test.ts` |
| Dev setup is same-origin through the Vite proxy (no cross-origin cookie exposure) | `apps/web/vite.config.ts` |

### Delivered in zip 07 (Stage 1 auth core): UNVERIFIED until the owner pastes passing output

| Control | Where |
|---|---|
| argon2id password hashing, explicit cost parameters (19 MiB, 2 passes, 1 lane; weak only when `NODE_ENV=test`) | `src/utils/password.ts` |
| Password policy: 10-128 chars, not common, not own email/username, not one repeated character. **The common list is a hand-written stopgap**; replace it with a real public list | `src/modules/auth/passwordPolicy.ts`, `src/data/common-passwords.txt` |
| Server-side sessions: 256-bit token, only its sha256 stored; HttpOnly + SameSite=Lax cookie (`Secure` in production); 30-day absolute expiry; new session on every login; revoke on logout; hourly purge of dead sessions | `src/modules/auth/session.service.ts`, `auth.routes.ts`, `server.ts` |
| CSRF layer 1: allowed `Origin` required on every unsafe method (missing = refused) | `src/middleware/originCheck.ts` |
| CSRF layer 2: `X-CSRF-Token` must equal the session's token (constant-time compare) | `src/middleware/auth.ts` |
| Generic login failure + dummy hash so unknown emails cost the same time as wrong passwords | `src/modules/auth/auth.service.ts` |
| Login lockout: 10 failed attempts / 15 min per (IP, email); sign-up 10 / hour per IP | `src/middleware/authRateLimit.ts` |
| Strict request schemas (unknown keys rejected); owner-user serializer is an allow-list | `packages/contracts/src/auth.ts`, `auth.serializers.ts` |

### Delivered in zip 08: UNVERIFIED until the owner pastes passing output

| Control | Where |
|---|---|
| Email verification (24 h, single use, only the newest link works, bound to the address) and password reset (1 h, single use, newest link only); only token hashes stored; tokens claimed atomically | `modules/auth/token.service.ts` |
| forgot-password always answers 202 and sends the mail without waiting, so neither the answer nor its timing reveals whether an account exists | `token.service.ts`, `auth.routes.ts` |
| Reset revokes every session; password change revokes all other sessions; a weak new password is refused before a reset link is consumed | `token.service.ts`, `users.service.ts` |
| Re-checking the password of a logged-in user (change password, delete account) is limited to 10 failures per 15 min per user; mail-sending endpoints 5/hour per IP | `middleware/authRateLimit.ts` |
| `PATCH /users/me` accepts only displayName, bio, username, profileVisibility (strict schema); email, id and verification state cannot be set | `contracts/src/auth.ts` |
| Account deletion needs the password and cascades to every owned row | `users.service.ts` |
| A mail outage never fails registration or reveals account existence (errors are logged without the address) | `modules/mail/mailer.ts` |

**Known limitation:** a verified email address cannot be changed yet (no change-email flow).

### Stage 2 library controls (zip 11, UNVERIFIED until the owner pastes passing tests)

| Control | Where |
|---|---|
| Every media/tag/genre query starts from the session's `userId` (`currentUserId(req)`), never from the body or URL; `PATCH` and `DELETE` repeat `userId` in the write itself | `modules/media/media.service.ts` |
| Another user's title, an unknown id and a malformed id all answer 404, so ids cannot be probed (this class of bug is called IDOR or BOLA) | `utils/ids.ts`, tests in `tests/media.test.ts` |
| Request bodies are `.strict()`: `userId`, `id`, `createdAt`, dates... are rejected, not ignored (mass assignment) | `packages/contracts/src/media.ts` |
| Genres must be predefined or the caller's own; tags are resolved inside the caller's own tags only | `genres.service.ts`, `tags.service.ts` |
| Source links: http(s) only; `javascript:`, `data:`, `file:`, `vbscript:`, `ftp:`, protocol-relative, spaces/control characters and `user:pass@` are refused. The web app must still render links with `rel="noopener noreferrer"` and `target="_blank"` | `isSafeSourceUrl` in contracts |
| Database backstops: CHECK on rating 0-10, year 1888-2100 and custom label only for Other; case-insensitive unique indexes for genres and tags | `media` migration, `tests/mediaDatabase.test.ts` |
| Responses use explicit allow-lists (no `userId`, no internal columns) and `Cache-Control: no-store` | `media.serializers.ts`, routers |
| Unknown query parameters are a 400, so a typo never silently returns an unfiltered list | `mediaListQuerySchema` |

Search text is escaped before it reaches `LIKE` (`utils/search.ts`): the owner's first test run VERIFIED that Prisma's `contains` does **not** escape `%`/`_` (searching `%` matched every title), and an unescaped lone `\` would be a database error. Fixed in zip 13; tests `treats % and _ ...` and `searches for a backslash ...`. Per-user quotas (maximum titles, tags, custom genres) are not implemented; planned for Stage 8.

**Not yet implemented** (planned for the stated stage): upload controls (Stage 3), share tokens and public projections (Stage 7), CSP tuned for the web app (Stage 8).

## 10. Reporting

Personal project: no public disclosure process yet. Revisit at Stage 8 if the app is deployed publicly.
