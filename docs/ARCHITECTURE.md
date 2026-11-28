# Architecture

> **Status: PLANNED.** Nothing in this document is implemented yet. See `status.md` for what exists.
> Items marked *(D#)* depend on an open decision in `DECISIONS.md`.

## 1. System overview

```
┌────────────────────────┐        ┌───────────────────────────┐        ┌──────────────┐
│  Browser (React SPA)   │  HTTPS │  API (Node + Express)     │  SQL   │  PostgreSQL  │
│  Vite, TS, Tailwind,   │ ─────▶ │  /api/v1/*                │ ─────▶ │  (Prisma)    │
│  Motion, TanStack Query│ cookie │  middleware → module      │        └──────────────┘
└──────────┬─────────────┘        │  routes → services →      │
           │                      │  Prisma → serializers     │        ┌──────────────┐
           │ signed upload        └───────────┬───────────────┘ ─────▶ │  Cloudinary  │
           └──────────────────────────────────┼─ signature / verify    │  (images)    │
                       direct upload (image bytes only)  ────────────▶ └──────────────┘
```

- The **browser** never sees database credentials or Cloudinary secrets.
- The **API** is the only component that talks to PostgreSQL and the only one that enforces authentication, ownership and visibility.
- **Cloudinary** stores image bytes. PostgreSQL stores only URLs and provider asset IDs.
- No Redis. No message queue. Add only with a real need (PRD §14.5).

## 2. Repository layout

```
mythoshelf/
├── apps/
│   ├── api/                      Express + Prisma backend
│   │   ├── prisma/               schema.prisma, migrations/, seed.ts
│   │   ├── src/
│   │   │   ├── config/           env parsing (Zod), constants
│   │   │   ├── database/         Prisma client, transaction helper
│   │   │   ├── middleware/       requestId, logger, security, auth, csrf, rateLimit, validate, errorHandler
│   │   │   ├── modules/          one folder per feature (see §4)
│   │   │   ├── routes/           mounts every module under /api/v1
│   │   │   ├── utils/            tokens, hashing, url-safety, pagination, httpErrors
│   │   │   ├── types/            express augmentation (req.auth), shared types
│   │   │   ├── app.ts            builds the Express app (no listen, so tests can import it)
│   │   │   └── server.ts         starts the HTTP server
│   │   └── tests/                integration tests (Supertest)
│   └── web/                      React SPA
│       └── src/
│           ├── api/              fetch client + one file per API area
│           ├── components/       design system (ui/) + layout/ shell
│           ├── features/         auth, library, media, collections, discover, share, stats, profile, settings
│           ├── hooks/            shared hooks (created when first needed)
│           ├── test/             test setup (MSW server, render helper)
│           ├── lib/              utils, constants, formatters
│           ├── routes/           router config + page components (HomePage, NotFoundPage), route guards (Stage 1)
│           └── styles/           Tailwind entry, design tokens
├── packages/contracts/           (D5=A) Zod schemas + enums + inferred types shared by api and web
├── docs/
├── scripts/
├── e2e/                          Playwright tests
└── docker-compose.yml            (D1=Docker) Postgres (+ Mailpit)
```

## 3. Technology choices

| Layer | Choice | Reason |
|---|---|---|
| UI | React + TypeScript + Vite | PRD §14.1 |
| Styling | Tailwind CSS with CSS-variable design tokens | Dark-first theme, consistent spacing, reusable primitives |
| Animation | Motion for React (`motion/react`) | PRD §18.3; gated by `prefers-reduced-motion` |
| Routing | React Router | PRD |
| Server state | TanStack Query | Caching, loading/error states, invalidation |
| Forms | React Hook Form + Zod resolver | Same Zod schemas validate client and server |
| API | Express + TypeScript | PRD §14.2 |
| Validation | Zod | Every request body, query and param is parsed before reaching a service |
| ORM | Prisma | PRD; typed queries, migrations |
| DB | PostgreSQL | PRD |
| Logging | pino (structured, with redaction) | Master Prompt §7 |
| Security headers | helmet | |
| Passwords | argon2id | A4 |

Installed versions and dependency policy: see `DEPENDENCIES.md` (source of truth).

## 4. Backend structure

### 4.1 Request pipeline (order matters)

```
request
 → requestId            attach a correlation id
 → httpLogger           structured log, secrets redacted
 → helmet               secure headers
 → cors                 explicit allow-list of origins, credentials: true
 → body parsers         JSON with a small size limit
 → cookie parser
 → rateLimit            global + stricter buckets (auth, forgot-password, uploads)
 → originCheck          unsafe methods must come from an allowed Origin
 → loadSession          reads cookie, hashes it, finds a live UserSession, sets req.auth
 → [requireAuth]        per-route: 401 if no session
 → [requireCsrf]        per-route (all authenticated unsafe methods): header must match session token
 → validate(schema)     Zod parse of params/query/body → typed, stripped input
 → route handler        thin: calls a service, returns a serializer's output
 → errorHandler         maps AppError / ZodError / Prisma errors to the standard error envelope
```

### 4.2 Module layout

Each feature lives in one folder:

```
modules/media/
  media.routes.ts       Express router: path + middleware + handler wiring only
  media.service.ts      business logic and authorisation; takes userId as an explicit argument
  media.schemas.ts      Zod schemas (or imported from packages/contracts)
  media.serializers.ts  maps DB rows to API shapes: separate "owner" and "public" projections
  media.types.ts        (if needed)
```

Modules planned: `auth`, `users`, `genres`, `tags`, `media`, `progress`, `moments`, `soundtracks`, `collections`, `shares`, `discover`, `interactions` (likes/bookmarks), `follows`, `analytics`, `uploads`, `activity`.

**Rules:**

1. Handlers never contain business logic.
2. Services receive `userId` from `req.auth.userId` (the verified session), **never** from body, query or params.
3. Every service query for private data includes the owner in its `where` clause (`where: { id, userId }`). A non-owned resource yields **404**, not 403, so existence isn't leaked.
4. Responses are built by **serializers**. Prisma rows are never returned directly. Public endpoints use separate `toPublic*` serializers with an explicit field allow-list.
5. Multi-step writes use `prisma.$transaction`.

### 4.3 Authentication and authorisation

- **Session:** on login, generate 32 random bytes; set it in cookie `mythoshelf_sid` (`HttpOnly; Secure` in prod; `SameSite=Lax`; `Path=/`). Store only `sha256(token)` in `UserSession`, with `expiresAt`, `lastSeenAt`, `revokedAt`, a per-session `csrfToken`, and a truncated user-agent.
- **Rotation:** a new session is issued at login; logout revokes the row; password change revokes all other sessions.
- **Three access levels**, each with its own code path:
  1. **Owner** routes: `requireAuth` + ownership-scoped queries.
  2. **Public** routes (`/users/:username`, `/discover/*`): optional auth; serializers expose only explicitly public fields; queries filter on `visibility = PUBLIC`.
  3. **Share-token** route (`/shares/:token`): no session; the token hash is looked up; revoked/expired links fail; only the fields in `Share.visibilityOptions` are returned.
- A frontend request for a private resource by an unauthorised viewer simply returns 404 from the backend. No frontend check is relied on.

### 4.4 Errors and responses

Standard envelope, pagination, error codes: see `API_SPECIFICATION.md`.

## 5. Image upload workflow (Cloudinary)

```
1. Web  → POST /uploads/signature {purpose: "poster"}         (session + CSRF)
2. API  → returns {cloudName, apiKey, timestamp, signature, folder, allowedFormats…}
          folder = mythoshelf/<env>/users/<userId>/posters      ← derived server-side
3. Web  → uploads the file straight to Cloudinary with those params
          (client-side pre-check: type + size, for UX only)
4. Web  → PATCH /media/:id {poster: {publicId}}               (session + CSRF)
5. API  → verifies via Cloudinary Admin API that publicId exists,
          lives inside the caller's folder, is an image, and is within size limits;
          saves posterUrl + posterProviderAssetId;
          queues deletion of the previous asset (if any)
```

Why this shape: image bytes skip our server, the API secret never reaches the browser, and a user can't attach someone else's asset because the API checks the folder path on confirmation. Upload limits (formats, max size) are enforced by the Cloudinary upload preset **and** re-checked at step 5.

Deletion: replacing or removing a poster, deleting media, or deleting an account deletes the Cloudinary asset. If Cloudinary is unreachable the asset ID goes into `PendingAssetDeletion` for retry, so storage doesn't leak silently.

## 6. Public/private sharing model

| Thing | Private by default | How it becomes visible to others |
|---|---|---|
| Profile | yes | `profileVisibility = PUBLIC` |
| Collection | yes | `visibility = PUBLIC` (independent of profile; see D3) |
| Media entry | yes (no flag) | Inside a PUBLIC collection (limited fields) or via a share link *(D2)* |
| Progress, notes, source link, key moments, soundtracks | yes | Only via a share link with that field enabled |
| Activity events | yes, always | Never exposed |

Share links: 256-bit random token, only its SHA-256 hash stored, shown once at creation (regenerate = revoke + create), optional expiry, revocable.

## 7. Frontend architecture

### 7.1 Routes

| Path | Screen | Access |
|---|---|---|
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Auth screens | guest only |
| `/` | Dashboard | auth |
| `/library` | My Library (grid/list, search, filters, sort) | auth |
| `/media/:id` | Media detail | auth (owner) |
| `/collections`, `/collections/:id` | My collections / one collection (owner) | auth |
| `/discover` | Discover | auth *(logged-out discovery: later)* |
| `/following` | Content from followed users | auth |
| `/statistics` | Personal stats | auth |
| `/profile` | Own profile editing | auth |
| `/settings` | Account, password, preferences, sessions, delete account | auth |
| `/u/:username` | Public profile | public |
| `/c/:collectionId` | Public collection | public |
| `/s/:token` | Shared item/collection | public, no login |
| `*` | Not found | public |

Add/edit media opens as a **drawer/dialog** over `/library` rather than a separate route, so filters stay in place.

### 7.2 Data layer

- `src/api/client.ts`: one `fetch` wrapper: `credentials: "include"`, JSON, attaches `X-CSRF-Token`, converts the error envelope into a typed `ApiError`, handles 401 by clearing session state.
- `src/api/<area>.ts`: plain functions (`getMedia`, `createMedia`…). No React in here.
- `src/features/<area>/queries.ts`: TanStack Query hooks + a **query-key factory** (`mediaKeys.list(filters)`), mutations that invalidate by key.
- Components receive data via hooks; they never call `fetch`.
- **No fake success:** mutations show success only in `onSuccess`; optimistic updates are limited to cheap, reversible actions (progress +1) and roll back on error.
- Filters live in the **URL search params** so views are shareable and the back button works.

### 7.3 Design system (`components/ui`)

Button, Input, Textarea, Select, Checkbox/Switch, Dialog, Drawer, DropdownMenu, Toast, Skeleton, EmptyState, ErrorState, Badge (genre/status), RatingControl, ProgressBar, PosterUploader, SearchInput, FilterBar, Tabs, Avatar, Tooltip. Built on Tailwind with tokens in `styles/tokens.css` (colours, radii, spacing, shadows, motion durations).

Domain components: `MediaCard` (grid) / `MediaRow` (list) / `MediaCardNoPoster`, `CollectionCard`, `ProgressControl`, `KeyMomentList`, `SoundtrackList`, `ShareDialog`.

Accessibility: semantic landmarks, visible focus rings, keyboard-operable dialogs/drawers (focus trap, Esc), labelled inputs, sufficient contrast.

### 7.4 Layout and motion

- Desktop/tablet: collapsible sidebar. Mobile: bottom tab bar (Dashboard, Library, Collections, Discover, More).
- Motion: page transitions, staggered card entrance (capped so large grids don't animate hundreds of nodes), hover/press, dialog/drawer transitions, `layout` animations on filter changes. A single `useReducedMotion` gate turns animations into instant state changes. Long lists use pagination, not "animate everything".

## 8. Testing architecture

| Level | Tooling | Scope |
|---|---|---|
| API integration | Vitest + Supertest, real PostgreSQL test DB (`mythoshelf_test`), migrations applied, tables truncated between tests | Every endpoint incl. ownership, visibility, validation, share tokens |
| Unit | Vitest | URL safety, token/hash utils, progress rules, serializers |
| Web | Vitest + React Testing Library + MSW | Forms, filters, empty/error states, responsive nav |
| E2E | Playwright | The Master Prompt §11 workflow (18 steps) + private-collection check |

Each stage ships its tests in the same zip as its code.

## 9. Observability

pino JSON logs with a request id on every line. Redacted: `authorization`, `cookie`, `set-cookie`, `password*`, tokens, emails in error payloads. No request bodies logged.

## 10. Implemented vs planned

| Area | State |
|---|---|
| Monorepo (npm workspaces), `packages/contracts`, API app/server split, env validation, request id + structured logging, helmet, CORS, global rate limit, JSON body limit, centralised error handler, `GET /api/v1/health`, Prisma 7 + PostgreSQL (Docker), genre seed, Vitest/Supertest tests | **Stage 0A: implemented, verified by owner** |
| Web foundation: Vite + React + TS + Tailwind v4 tokens, React Router (data mode), TanStack Query, API client with Zod validation and a single `ApiError` shape, Motion with reduced-motion respected, skip link/landmarks, live health card, Vitest + RTL + MSW tests, lint rule banning `dangerouslySetInnerHTML` | **Stage 0B: implemented; automated checks verified by owner** |
| Sessions, CSRF/origin checks, `validate()` middleware, all feature modules, web app, uploads, sharing | **Planned** |

Prisma note: this project uses **Prisma 7**, which needs a driver adapter (`@prisma/adapter-pg`), a `prisma.config.ts` for the connection URL, and generates the client into `apps/api/src/generated/prisma` (git-ignored, created by `npm run db:generate`).
