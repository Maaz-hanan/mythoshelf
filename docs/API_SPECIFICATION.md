# API Specification

> **Status: PLANNED CONTRACT.** Stage 2 endpoints (genres, tags, media; zip 11) are written and **UNVERIFIED** until the owner pastes passing output; §5 ends with what Stage 2 actually implements. Only `/health` is verified by the owner. Stage 1 endpoints from zip 07 (register, login, logout, me) were reported all-green by the owner (no output pasted). Zip 08 endpoints are written but **UNVERIFIED** until the owner pastes passing test output. Each stage marks its endpoints in §14. Field-level schemas live as Zod schemas in code (`packages/contracts` if D5=A) and will be mirrored here as they are built.

Base URL: `/api/v1`. JSON only. UTF-8.

## 1. Conventions

### 1.1 Authentication

| Label | Meaning |
|---|---|
| **Public** | No session required |
| **Optional** | Session optional; response depends on viewer (never reveals private data either way) |
| **Session** | Valid session cookie required, else `401` |
| **Session+CSRF** | Session **and** `X-CSRF-Token` header (all authenticated `POST/PUT/PATCH/DELETE`) |

- Cookie: `mythoshelf_sid` (HttpOnly, Secure in prod, SameSite=Lax).
- CSRF token is returned by `GET /auth/me` and login/register responses (`data.csrfToken`).
- All unsafe methods (incl. public ones like login) must carry an allowed `Origin`, else `403 CSRF_INVALID`. **A request with no `Origin` header is refused too** (decision 2026-11-28); curl needs `-H 'Origin: http://localhost:5173'`.
- Request bodies of the auth endpoints are validated with `.strict()` Zod schemas: unknown fields give `400`.
- Auth responses carry `Cache-Control: no-store`.
- The user's identity always comes from the session. No endpoint accepts a `userId` to act on someone's behalf.

### 1.2 Success envelope

```json
{ "data": { }, "meta": { } }
```
`meta` is present on paginated lists:
```json
{ "data": [ ], "meta": { "page": 1, "pageSize": 24, "total": 137, "totalPages": 6 } }
```
Deletes return `204 No Content`. Creates return `201`.

### 1.3 Error envelope

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Human-readable summary",
             "details": [ { "path": "sourceUrl", "message": "Unsupported URL scheme" } ],
             "requestId": "b6f1…" } }
```

| HTTP | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body/query/param failed Zod validation (incl. disallowed fields for the media type) |
| 401 | `UNAUTHENTICATED` | No/expired/revoked session; bad login credentials use `INVALID_CREDENTIALS` |
| 401 | `INVALID_CREDENTIALS` | Login failed (same message for unknown email and wrong password) |
| 400 | `INVALID_TOKEN` | Password-reset or email-verification token is unknown, used or expired (zip 08; decision 2026-11-28) |
| 403 | `CSRF_INVALID` | Missing/invalid CSRF token or disallowed Origin |
| 403 | `FORBIDDEN` | Authenticated but action not allowed (e.g. email not verified for a gated action) |
| 404 | `NOT_FOUND` | Doesn't exist **or isn't yours / isn't public** (existence is never leaked) |
| 409 | `CONFLICT` | Unique violation (username/email taken, duplicate genre/tag, already in collection) |
| 410 | `SHARE_EXPIRED` | Valid share token whose `expiresAt` has passed |
| 413 | `PAYLOAD_TOO_LARGE` | Body over limit |
| 429 | `RATE_LIMITED` | Includes `Retry-After` header |
| 500 | `INTERNAL_ERROR` | Never includes stack traces or SQL |

Revoked and unknown share tokens both return `404 NOT_FOUND`.

### 1.4 Pagination, sorting, filtering

- `page` (default 1) and `pageSize` (default 24, max 50).
- Sorting always has a final tiebreaker on `id`, so pages never overlap or skip.
- Filters combine with AND. Unknown query parameters are rejected (`400`).

### 1.5 Representations

- Dates: ISO 8601. (`dateStarted`/`dateCompleted` do not exist: decision S15.)
- `personalRating`: `number | null` (0–10, one decimal). Never `0` for "unrated".
- IDs: UUID strings.
- **Owner representation** (`Media`): full record. **Public representation**: allow-listed fields only (§10).

## 2. Authentication (Stage 1)

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/auth/register` | Public | `{ email, username, password, displayName? }` | `201 { user, csrfToken }`; sets cookie. Password ≥ 10 chars; username `[a-z0-9_]{3,30}`, reserved names blocked. A verification email is sent. |
| POST | `/auth/login` | Public | `{ email, password }` | `200 { user, csrfToken }`; sets cookie; new session each time |
| POST | `/auth/logout` | Session+CSRF | – | `204`; revokes session, clears cookie |
| GET | `/auth/me` | Session | – | `200 { user, preferences, csrfToken }` |
| POST | `/auth/forgot-password` | Public | `{ email }` | **Always** `202`, whether or not the email exists |
| POST | `/auth/reset-password` | Public | `{ token, newPassword }` | `204`; token single-use, ~1h; revokes all sessions |
| POST | `/auth/verify-email` | Public | `{ token }` | `204` |
| POST | `/auth/resend-verification` | Session+CSRF | – | `202` |

Rate limits: login/register/forgot/reset per IP (and per email for login) with stricter buckets than the global one.

## 3. Users and profiles (Stage 1, 7)

| Method | Path | Auth | Notes |
|---|---|---|---|
| PATCH | `/users/me` | Session+CSRF | `{ displayName?, bio?, username?, profileVisibility?, avatar? }`. Avatar uses the upload flow (§12) |
| PATCH | `/users/me/password` | Session+CSRF | `{ currentPassword, newPassword }`; revokes other sessions |
| GET / PATCH | `/users/me/preferences` | Session(+CSRF) | `{ showPosters, defaultLibraryView, dashboardWidgets, publicStatsEnabled }` |
| DELETE | `/users/me` | Session+CSRF | `{ password }` confirmation; deletes account per the policy in DATABASE_SCHEMA §5; `204` |
| GET | `/users/:username` | Optional | Public profile. `404` if profile is PRIVATE (even to logged-in non-owners). Returns displayName, bio, avatar, counts, PUBLIC collections (summary), `isFollowing`, stats only if `publicStatsEnabled` |
| GET | `/users/:username/followers` | Optional | Paginated; `404` if profile PRIVATE |
| GET | `/users/:username/following` | Optional | Same |
| POST | `/users/:userId/follow` | Session+CSRF | `201`. `400` if self; `404` if target profile is PRIVATE; `409` if already following |
| DELETE | `/users/:userId/follow` | Session+CSRF | `204` (idempotent) |
| GET | `/users/me/following-feed` | Session | PUBLIC collections of followed users with PUBLIC profiles, newest-updated first (powers `/following`) |

## 4. Genres and tags (Stage 2)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/genres` | Session | Predefined + the caller's own genres, each with `isCustom` |
| POST | `/genres` | Session+CSRF | `{ name }`; `409` if duplicate (case-insensitive) |
| DELETE | `/genres/:id` | Session+CSRF | Own custom genres only; `409` with `{ usageCount }` unless `?force=true`. **Not built yet (S17)** |
| GET | `/tags` | Session | Own tags with usage counts |
| POST | `/tags` | Session+CSRF | `{ name }`. **Not built yet (S17):** tags are created through `tagNames` on a title |
| DELETE | `/tags/:id` | Session+CSRF | Removes links, not media |

## 5. Media (Stage 2, 3, 6)

| Method | Path | Auth |
|---|---|---|
| GET | `/media` | Session |
| POST | `/media` | Session+CSRF |
| GET | `/media/:id` | Session (owner) |
| PATCH | `/media/:id` | Session+CSRF (owner) |
| DELETE | `/media/:id` | Session+CSRF (owner) |
| DELETE | `/media/:id/poster` | Session+CSRF (owner) |

**`GET /media` query:**

| Param | Type | Notes |
|---|---|---|
| `q` | string | title, genre name or tag name contains (case-insensitive) |
| `type` | MediaType (repeatable) | |
| `genre` | genre id (repeatable) | match any |
| `tag` | tag id (repeatable) | match any |
| `status` | MediaStatus (repeatable) | |
| `ratingMin`, `ratingMax` | number | unrated titles excluded when set |
| `unrated` | boolean | only unrated |
| `addedFrom`, `addedTo` | date | |
| `completedFrom`, `completedTo` | date | |
| `completion` | `completed` \| `incomplete` | |
| `collectionId` | uuid | must be the caller's collection, else `404` |
| `sort` | `recentlyAdded` (default) \| `recentlyUpdated` \| `titleAsc` \| `ratingDesc` \| `ratingAsc` \| `recentlyCompleted` | Unrated titles sort last for rating sorts |
| `page`, `pageSize` | | |

List items use a **card** shape: `id, title, mediaType, customTypeLabel, status, personalRating, posterUrl, genres[{id,name}], progress{summary fields}, hasSourceUrl, releaseYear, createdAt, updatedAt`.

**`POST /media` / `PATCH /media/:id` body (PATCH = partial):**

```json
{
  "title": "string, required on create, 1–200",
  "mediaType": "MOVIE | TV_SHOW | ANIME | MANGA | MANHWA | OTHER (required on create)",
  "customTypeLabel": "string, only with OTHER",
  "description": "string ≤ 5000", "releaseYear": 2019,
  "genreIds": ["uuid"], "tagNames": ["string"],
  "personalRating": 8.5, "status": "IN_PROGRESS",
  "sourceUrl": "https://…", "personalNotes": "string ≤ 10000",
  "dateStarted / dateCompleted": "REMOVED (decision S15): sending them is a 400",
  "poster": { "publicId": "…" }
}
```
`genreIds` must reference predefined genres or the caller's own (else `400`). `tagNames` are created on the fly for the caller. Setting a field to `null` clears it. `PATCH` with `status` or `dateCompleted` writes an `ActivityEvent`.

`GET /media/:id` returns the full owner record plus `genres`, `tags`, `progress`, `collections[{id,name}]`, `momentCount`, `soundtrackCount`.

### 5.1 What Stage 2 implements (zip 11, UNVERIFIED)

- **Endpoints:** `GET /genres`, `POST /genres`, `GET /tags`, `GET /media`, `POST /media`, `GET /media/:id`, `PATCH /media/:id`, `DELETE /media/:id`. Poster endpoints: Stage 3. All need a session; writes also need Origin + `X-CSRF-Token`. Every response has `Cache-Control: no-store`.
- **`GET /media` parameters:** `q`, `type`*, `status`*, `genre`*, `tag`* (*repeatable, "any of"; different filters combine with AND), `sort` (`recentlyAdded` default, `recentlyUpdated`, `titleAsc`, `ratingDesc`, `ratingAsc`; unrated last for both rating sorts), `page` (default 1), `pageSize` (default 24, max 50). Any other parameter is a `400`. The rating, date, completion and collection filters and `recentlyCompleted` are **not** implemented (S15/S16).
- **List response:** `{ "data": [card], "meta": { page, pageSize, total, totalPages } }`. Card: `id, title, mediaType, customTypeLabel, status, personalRating (number|null), releaseYear, hasSourceUrl, genres[{id,name}], createdAt, updatedAt`. No `progress`/`posterUrl` yet (Stages 4/3).
- **Detail response** `{ "data": { "media": ... } }`: card fields plus `description, sourceUrl, personalNotes, tags[{id,name}]`. Create returns `201` with the same shape; `PATCH` returns `200`; `DELETE` returns `204`.
- **Body rules:** `title` 1-200 (trimmed), `mediaType` required on create; `releaseYear` 1888-2100; `personalRating` 0-10 with one decimal or `null`; `sourceUrl` http(s) only, no spaces/control characters, no `user:pass@`, max 2048, stored as typed; `description` <= 5000, `personalNotes` <= 10000 (blank text becomes `null`); `customTypeLabel` only with `OTHER` (changing the type away from `OTHER` clears it); `genreIds` <= 20, predefined or own (otherwise `400` with detail path `genreIds`); `tagNames` <= 20. On `PATCH`, `genreIds`/`tagNames` replace the whole set; `null` clears optional fields; title, type and status cannot be cleared; an empty body is a `400`.
- **Genres:** `GET /genres` -> `{ data: { genres: [{ id, name, isCustom }] } }`; `POST /genres { name }` -> `201 { data: { genre } }`, `409 CONFLICT` (detail path `name`) when a predefined or own genre has the same name ignoring case; names are trimmed with inner spaces collapsed, 1-40 characters. `GET /tags` -> `{ data: { tags: [{ id, name, usageCount }] } }`.

## 6. Progress (Stage 4)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/media/:id/progress` | Session | Current + previous values |
| PUT | `/media/:id/progress` | Session+CSRF | Replaces progress fields. Allowed fields depend on media type (DATABASE_SCHEMA §7); others → `400`. Stores previous values. Response: `{ progress, statusChanged: boolean, status }`. `{ "undo": true }` restores the previous values. |

## 7. Key moments and soundtracks (Stage 4)

| Method | Path | Auth |
|---|---|---|
| GET | `/media/:id/moments` | Session (owner) |
| POST | `/media/:id/moments` | Session+CSRF |
| PATCH | `/moments/:momentId` | Session+CSRF (owner of parent media) |
| DELETE | `/moments/:momentId` | Session+CSRF |
| GET | `/media/:id/soundtracks` | Session |
| POST | `/media/:id/soundtracks` | Session+CSRF |
| PATCH | `/soundtracks/:soundtrackId` | Session+CSRF |
| DELETE | `/soundtracks/:soundtrackId` | Session+CSRF |

Moment body: `{ title, description?, seasonNumber?, episodeNumber?, timestampSeconds?, chapterNumber?, pageNumber? }` (fields validated per media type).
Soundtrack body: `{ title, artist?, platform, externalUrl, personalNote? }`. `platform` is validated against the URL host when it is `YOUTUBE`/`SPOTIFY`/`APPLE_MUSIC`; `OTHER` accepts any safe URL.
`:momentId`/`:soundtrackId` routes resolve ownership through the parent media (`where: { id, media: { userId } }`).

## 8. Collections (Stage 5)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/collections` | Session | Own collections, paginated, with `itemCount`, cover/poster mosaic |
| POST | `/collections` | Session+CSRF | `{ name, description?, visibility? (default PRIVATE), cover? }` |
| GET | `/collections/:id` | Session (owner) | Collection + ordered items (card shape), paginated |
| PATCH | `/collections/:id` | Session+CSRF (owner) | name, description, visibility, cover |
| DELETE | `/collections/:id` | Session+CSRF (owner) | `204`; media untouched |
| POST | `/collections/:id/items` | Session+CSRF (owner) | `{ mediaId }`; media must be the caller's (`404` otherwise); `409` if already present; appended at end |
| DELETE | `/collections/:id/items/:mediaId` | Session+CSRF (owner) | `204` |
| PUT | `/collections/:id/items/order` | Session+CSRF (owner) | `{ mediaIds: [...] }` must be exactly the current set; renumbers in a transaction |

## 9. Sharing (Stage 7)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/shares` | Session+CSRF | `{ resourceType: "MEDIA"\|"COLLECTION", resourceId, visibilityOptions, expiresAt? }`. Caller must own the resource. Response includes the **token and URL once**; only the hash is stored. |
| GET | `/shares` | Session | Caller's shares (no tokens), filterable by resource |
| DELETE | `/shares/:id` | Session+CSRF (owner) | Revokes (`revokedAt`) → `204` |
| GET | `/shares/:token` | Public | Returns only the shared resource and only enabled fields. `404` if unknown/revoked, `410 SHARE_EXPIRED` if expired. Response header `Cache-Control: no-store`; `X-Robots-Tag: noindex`. |

"Regenerate" = revoke old + create new (two calls, or one convenience `POST /shares/:id/regenerate`).

`visibilityOptions` for a media share: `{ rating, notes, progress, sourceUrl, keyMoments, soundtracks, genres, tags }` (booleans; title, type, poster are always shown). For a collection share: `{ rating, genres }` plus the media-level toggles applied to each item.

## 10. Discovery and interactions (Stage 7)

All **Optional** auth. Only `visibility = PUBLIC` collections are ever queried (see D3 for owner display).

| Method | Path | Notes |
|---|---|---|
| GET | `/discover` | Sections: `popularCollections`, `recentCollections`, `recentTitles`, `popularGenres`, `suggestedProfiles`. Ranking is transparent: popular = `likeCount` then `updatedAt`. |
| GET | `/discover/collections` | `q`, `genre`, `sort=popular\|recent`, pagination |
| GET | `/discover/collections/:id` | One PUBLIC collection (public projection). `404` if private |
| GET | `/discover/media` | `q`, `type`, `genre`: titles inside PUBLIC collections, public projection (D2) |
| GET | `/discover/users` | `q`: PUBLIC profiles only |
| POST / DELETE | `/collections/:id/like` | Session+CSRF. Target must be a PUBLIC collection (else `404`). `409` on duplicate POST; DELETE is idempotent |
| POST / DELETE | `/collections/:id/bookmark` | Same |
| GET | `/bookmarks` | Session: the caller's bookmarked collections that are still PUBLIC |

**Public media projection (default, always safe):** `id` (a per-collection item reference, not an owner-media lookup key), `title, mediaType, posterUrl, releaseYear, genres`. Never: notes, progress, source URL, moments, soundtracks, tags, rating (unless owner enabled), activity, owner email.

## 11. Analytics (Stage 5)

| Method | Path | Notes |
|---|---|---|
| GET | `/analytics/overview` | Totals by type/status, averages (only over rated titles), currently watching/reading, total chapters read (sum of known `currentChapter`) |
| GET | `/analytics/genres` | Top genres by title count |
| GET | `/analytics/activity` | Monthly additions, completion trend, recent `ActivityEvent`s |

Statistics never fabricate: unknown totals stay unknown; averages over zero rated titles return `null`.

## 12. Uploads (Stage 3)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/uploads/signature` | Session+CSRF | `{ purpose: "poster"\|"avatar"\|"collectionCover" }` → `{ cloudName, apiKey, timestamp, signature, folder, allowedFormats, maxBytes }`. Folder derived from session user. Rate-limited. |
| DELETE | `/uploads/:assetId` | Session+CSRF | Deletes an unattached asset **inside the caller's folder** only |

Confirmation happens when the asset reference is saved (`PATCH /media/:id`, `PATCH /collections/:id`, `PATCH /users/me`); see ARCHITECTURE §5. Allowed formats: jpg, png, webp (avif optional). Max size 5 MB (configurable).

## 13. Health

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | Public | `200 { data: { status: "ok", db: "up" } }`; `503 { data: { status: "error", db: "down" } }` if the DB is unreachable. Exposes no versions or secrets. (Stage 0A) |

## 14. Implementation status

| Group | Stage | State |
|---|---|---|
| Health | 0A | Implemented, verified by owner (Stage 0A) |
| `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | 1 (zip 07) | Written, **UNVERIFIED** (awaiting owner's test output) |
| `POST /auth/verify-email`, `/auth/resend-verification`, `/auth/forgot-password`, `/auth/reset-password`; `PATCH /users/me`, `PATCH /users/me/password`, `GET`/`PATCH /users/me/preferences`, `DELETE /users/me` | 1 (zip 08) | Written, **UNVERIFIED** |
| Genres (`GET`, `POST`), tags (`GET`), media CRUD/list | 2 (zip 11) | Written, **UNVERIFIED** (see §5.1 for the exact scope) |
| Uploads, poster | 3 | Planned |
| Progress, moments, soundtracks | 4 | Planned |
| Collections, analytics | 5 | Planned |
| Search/filter hardening, indexes | 6 | Planned |
| Public profiles, follow, discover, likes, bookmarks, shares | 7 | Planned |
