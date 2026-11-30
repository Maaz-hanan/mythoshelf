# MythoShelf — Project Status & Agent Handoff

> **Every zip delivery includes an updated copy of this file.**
> If you are an AI agent picking this project up: read this file first, then follow "How to resume".

**Last updated:** 2026-11-30 · **Last delivery:** `mythoshelf-16-handoff-2.zip` (docs only; the previous agent's last code zip is 15) (written by the second agent; **UNVERIFIED** until the owner pastes output)

---

## 0. Handoff briefing (read this first if you are a new agent)

> **Update 2026-11-30 (second handoff, after zip 16):** the owner is switching agents again. Use `docs/HANDOFF_PROMPT.md` (rewritten for this handoff). State at handoff: Stage 1 owner-reported working; Stage 2 API (zips 11-13) and web Library (zips 14-15) written. **VERIFIED by pasted output:** zip 12 migration applied and 174 of 175 API tests passed (the failing one was fixed in zip 13); web tests after zip 14: 95 of 97 passed. **UNVERIFIED:** zip 13 and zip 15 results (the owner was applying zip 15 when the handoff was requested; a stale same-name zip was applied once, so check `grep -n "showPosters: true, defaultLibraryView" apps/web/src/features/library/library.test.tsx` prints a line); API tests on the latest code (the last attempt failed only because the Docker database was not running); `npm run lint` and `typecheck` output for zips 09-15; the browser click-through of the Library; owner's answer to S18 (statuses). Lessons learned in this session are in section 9.

> **Update 2026-11-28:** the handoff happened. The new agent read everything, the owner approved the Stage 1 plan (decisions S1-S8 in `docs/DECISIONS.md`) and zip 07 was written. The package.json files, lockfile and the `init` migration were seen in the handoff bundle (the "never saw them" notes below are outdated). The agent's sandbox has **no network, no Docker, no Postgres**: it cannot run tests, so everything it writes is unverified until the owner pastes output.

The owner is switching AI agents. A ready-made prompt for the new agent is in `docs/HANDOFF_PROMPT.md`; the owner pastes it together with a bundle of the project files. If you are that new agent, follow the prompt: first reply = summary + questions + Stage 1 plan, **no code**.

**What is VERIFIED (owner pasted proof, 2026-11-28):** typecheck passes in api/web/contracts; 13 API tests and 15 web tests pass; lint passes; `npm run build -w @mythoshelf/web` succeeds; `npm audit` = 0 vulnerabilities; API health tests pass against Docker Postgres; the `init` migration exists (test output: "1 migration found in prisma/migrations"); genre seeding is proven in the **test** database by `database.test.ts`. The owner said the dev-database seed (`npm run db:seed`) was green, but its output was never pasted, so treat the dev-DB genre count as unverified.

**What is UNVERIFIED:** the browser view of http://localhost:5173; `eslint-plugin-react-hooks` version; contents of the owner's `package.json` files and `apps/api/prisma/migrations/` (agents never saw them; ask the owner to `cat`/`ls` before depending on them); anything written after this file's date.

**Things that already went wrong once (do not repeat):**
1. Library code written from memory against old APIs (MSW 3 renamed `onUnhandledRequest` → `onUnhandledFrame`). Check current docs first.
2. Telling the owner to run `npm install -w <workspace>` before the workspace existed in the lockfile (first run only registers it; run again).
3. `overrides` in `package.json` did not take effect until `npm update effect` (lockfile pinned an old version).
4. Forgetting to attach a zip (always call the file-present/attach step and confirm the owner has the file).
5. Assuming the owner ran the `unzip` step (they had not once; the symptom was `No workspaces found`). Ask for `ls` output when something is "missing".
6. A `(.venv)` in the owner's prompt is just a Python venv; it is unrelated to this Node project. Nothing is lost by leaving it.

**Owner's standing requests (original wording summarised):** deliver *all* changes as zip files plus the Mac terminal commands so the files simply replace the existing ones; keep `status.md` updated and include it in *every* zip so any agent can resume; teach like a senior dev to an intern; give a handoff prompt that prevents hallucination (`docs/HANDOFF_PROMPT.md`).

**Owner's workflow reality:** the owner runs the commands and pastes the raw terminal output back. Treat pasted output as the only proof. Keep replies copy-paste friendly and say what success looks like.

## 1. What this project is

**MythoShelf** is a full-stack personal entertainment library (movies, TV, anime, manga, manhwa) with optional, privacy-first social discovery. Source of truth for requirements: `docs/PRD.md`. Source of truth for *how* to work: `docs/MASTER_PROMPT.md`.

Owner is on **macOS**. Project root: `~/Developer/mythoshelf`. The owner treats this as a **learning project**.

### Teaching mode (owner request, 2026-11-27: applies to every agent)

The owner is a final-year CSE student who knows Python, Java, C, SQL and database fundamentals but has **not built a product before** (frameworks, Docker, frontend/backend/API, deployment are new). Act as a **senior developer mentoring an intern**:

- After every delivery, include a short **lesson** in the chat and save the fuller version as `docs/learning/NN-<slug>.md` inside the zip. Explain *what we built, why this design, how it fits the whole*, and mention the trade-offs.
- Define every new term at first use, with an analogy to Python/Java/C/SQL when one exists.
- Prefer small "try it yourself" exercises (commands to run, files to read, something safe to break) and 3-5 check-your-understanding questions. Respond to the owner's answers.
- Don't drown them in theory: depth proportional to what was just built.
- Never present code as magic: point to the files that matter and the order to read them.

## 2. How to resume (for any AI agent)

1. Read this file fully.
2. Read, in order: `docs/PRD.md` → `docs/MASTER_PROMPT.md` → `docs/DECISIONS.md` → `docs/DEPENDENCIES.md` (**installed versions: never assume versions or APIs not listed there**) → `docs/ARCHITECTURE.md` → `docs/IMPLEMENTATION_PLAN.md`. Read `DATABASE_SCHEMA.md`, `API_SPECIFICATION.md`, `SECURITY.md` when working on the relevant stage.
3. Check "Current state" and "Next actions" below. Do **only** what they say, unless the owner redirects.
4. Inspect the actual files on disk before changing anything. This file can be stale; the disk is the truth. If they disagree, tell the owner.
5. Do not claim a feature is complete until backend + frontend + validation + tests exist and were verified (Master Prompt §16).

### Delivery protocol (how the owner receives changes)

- Every change set is delivered as **one zip** named `mythoshelf-NN-<slug>.zip` (NN increments from 00).
- The zip contains files at their **final relative paths from the project root** (no wrapping folder), including an updated `status.md`.
- Owner applies it with:
  ```bash
  cd ~/Developer/mythoshelf && unzip -o ~/Downloads/mythoshelf-NN-<slug>.zip
  ```
  `unzip -o` overwrites existing files without prompting. It **cannot delete** files, so any deletions are given as explicit `rm` commands next to the unzip command.
- After the unzip, the agent gives the exact terminal commands to install / migrate / run / test, and says what the owner should see when it works.
- Never include secrets. `.env` files are created by the owner from `.env.example`.
- **Never overwrite `package.json` or `package-lock.json` via a zip** once dependencies are installed (it would erase the owner's resolved versions). Dependency changes are given as `npm install ...` commands; script changes as `npm pkg set scripts.<name>="..."` commands. The owner's `package.json` files are the truth.
- **`apps/api/prisma/migrations/` is generated on the owner's machine** by `prisma migrate dev` and is not in zips. Never hand-write migration SQL; for raw-SQL additions use `migrate dev --create-only` and give the SQL to add. If you need to know the current migrations, ask the owner to run `ls apps/api/prisma/migrations`.
- Owner runs shell commands in zsh on macOS. Give copy-pasteable blocks; say what success looks like.
- The previous agents' sandbox had **no network**: they could not run `npm install`, Prisma, Docker or the tests, so all code was unverified until the owner ran it. **Check what your own environment can do** and state it to the owner. If you cannot run code, treat everything you write as unverified and ask for pasted output.
- Update the "Change log", "Progress", "Current state" and "Next actions" sections of this file in every delivery.

### Non-negotiable rules (summary of Master Prompt §3)

Inspect before changing · architecture before code · no fake functionality · no fake success states · security enforced on the backend · don't break existing features · document non-obvious decisions · tests accompany features · don't silently simplify PRD features · don't ask questions the PRD already answers.

## 3. Current state

| Item | State |
|---|---|
| Stage 1 | **Owner-reported working (2026-11-29: "everything seems to be working", no output pasted).** Details:  Zips 07 (API auth core) and 08 (verification, reset, profile, password, preferences, delete account): owner replied "all green" (no output pasted, so recorded as owner-reported). Zip 09 (web: screens, session handling, guards, tests) written, **UNVERIFIED** until the owner pastes output. Treated as done unless a problem turns up; paste output if you want it recorded as verified. Zip 10 adds a show/hide eye button to every password field (owner request), unverified. |
| Phase | **Stages 0A and 0B complete.** Owner-verified on 2026-11-28: `npm run typecheck`, `npm test` (13 API + 15 web tests), `npm run lint`, `npm run build -w @mythoshelf/web`, `npm audit` (0 vulnerabilities). **Not yet confirmed by the owner:** visually opening http://localhost:5173 in the browser. Next: Stage 1. |
| Web app | `apps/web` runs and is tested: Vite 8 + React 19 + TS + Tailwind 4 tokens, React Router 7 data mode, TanStack Query 5, Zod-validated API client (`ApiError`), live health card, Vitest + RTL + MSW 3 tests. Root ESLint has react-hooks rules and bans `dangerouslySetInnerHTML`. |
| Open items | (1) Owner to open the app in the browser and confirm the System status card shows "API and database are running." (2) Build warns about a 567 kB JS chunk: harmless now, address with lazy routes in Stage 8. (3) `eslint-plugin-react-hooks` version unrecorded. |
| Environment | macOS 15.7.3 arm64, zsh, Node v22.19.0, npm 10.9.3 (npm 12 exists; not required), git 2.51.0, Homebrew, Docker 28.4.0 + Compose v2.39.4, no local `psql` (use `docker exec -it mythoshelf-db psql ...`). Owner's terminal has a Python `.venv` active; irrelevant to this Node project (explained to owner). |
| Daily routine for owner | open Terminal → `cd ~/Developer/mythoshelf` → start Docker Desktop → `npm run db:up` → tab 1: `npm run dev:api` → tab 2: `npm run dev:web` → open http://localhost:5173 |
| Handoff | Owner is switching to a new AI agent after zip 06. Prompt: `docs/HANDOFF_PROMPT.md`. |
| Lessons delivered | L01 how the pieces fit, L02 dependencies and audit, L03 frontend fundamentals, L04 authentication backend, L05 email tokens and account safety, L06 forms and the browser session, L07 library data model and ownership (zip 11), L08 the library screen: URL as state, queries and mutations (zip 14) (`docs/learning/`). Owner has not yet answered any check questions. |

## 4. Progress

Legend: ⬜ not started · 🟨 in progress · ✅ done and verified

| Stage | Description | State |
|---|---|---|
| Planning | PRD, architecture, DB schema, API spec, security, plan, setup docs | ✅ approved 2026-11-27 (D1–D5 → recommendations) |
| 0A | Repo, API skeleton, Prisma, Postgres, health check, API tests | ✅ verified by owner |
| 0B | Web skeleton, Tailwind, design tokens, proxy to API, web tests | ✅ verified by owner (automated checks; browser look pending) |
| 1 | Auth and profiles (07, 08, 09 owner-reported working; 10 eye toggle unverified) | ✅ owner-reported |
| 2 | Personal library (11 = API: first run had one rule wrong; 12 = fix, VERIFIED by pasted output; 13 = search fix, unverified; 14 = web Library, unverified). Decisions S15-S23: no dates on titles, scope limits, library pages instead of a drawer | 🟨 |
| 3 | Image uploads (Cloudinary) and media detail page | ⬜ |
| 4 | Progress, key moments, soundtracks | ⬜ |
| 5 | Collections and dashboard | ⬜ |
| 6 | Search, filtering, performance | ⬜ |
| 7 | Social features, discovery, sharing | ⬜ |
| 8 | Quality, security hardening, E2E, deployment | ⬜ |

## 5. Decisions

Full text and rationale: `docs/DECISIONS.md`.

| ID | Topic | State |
|---|---|---|
| D1 | Local Postgres via **Docker Compose** | ✅ resolved |
| D2 | No per-media visibility flag; public only via PUBLIC collections or share links | ✅ resolved |
| D3 | PUBLIC collection of a PRIVATE profile is viewable; owner shown as "private user" | ✅ resolved |
| D4 | "Categories" = `customTypeLabel` on `OTHER` for now | ✅ resolved |
| D5 | Shared `packages/contracts` | ✅ resolved |
| A1–A12 | Defaults (monorepo, argon2id, DB sessions, signed Cloudinary uploads, ...) | ✅ accepted |
| P1 | **Prisma 7** (not 8): needs driver adapter `@prisma/adapter-pg`, `prisma.config.ts`, generated client at `apps/api/src/generated/prisma` | ✅ agent decision, see DECISIONS.md |

## 6. Files that exist

```
status.md  README.md  .gitignore  .nvmrc  .editorconfig  .prettierrc.json  .prettierignore
package.json  tsconfig.base.json  eslint.config.mjs  docker-compose.yml
docker/postgres/init/01-create-test-db.sql
docs/learning/01-how-the-pieces-fit.md
docs/learning/02-dependencies-and-audit.md
docs/learning/03-frontend-fundamentals.md
docs/DEPENDENCIES.md
docs/HANDOFF_PROMPT.md
docs/  PRD.md  MASTER_PROMPT.md  ARCHITECTURE.md  DATABASE_SCHEMA.md  API_SPECIFICATION.md
       IMPLEMENTATION_PLAN.md  SECURITY.md  SETUP.md  DECISIONS.md
scripts/check-env.sh
packages/contracts/   package.json tsconfig.json src/{index,enums,errors,health}.ts
apps/web/
  package.json tsconfig.json vite.config.ts vitest.config.ts index.html
  src/ main.tsx
       api/{client,auth,users,health}.ts (+ client.test.ts, client.csrf.test.ts)
       components/ui/{Button,Card,TextField,TextAreaField,FormAlert,ToastProvider}.tsx + toast-context.ts
       components/layout/AppShell.tsx
       features/auth/{AuthLayout,PageLoading,RequireAuth,GuestOnly,LoginPage,RegisterPage,ForgotPasswordPage,
                      ResetPasswordPage,VerifyEmailPage,VerificationBanner}.tsx, session.ts, formErrors.ts
                      (+ authPages.test.tsx, session.test.tsx, formErrors.test.ts)
       features/profile/{ProfilePage.tsx,profile.test.tsx}
       features/settings/{SettingsPage,ChangePasswordForm,DeleteAccountSection}.tsx, settings.test.tsx
       features/status/{HealthStatus.tsx,queries.ts,HealthStatus.test.tsx}
       features/library/{LibraryPage,MediaItems,MediaForm,MediaFormPage,MediaDetailPage,GenrePicker,TagInput}.tsx,
                        {queries,filters,labels,formModel}.ts (+ library/mediaForm/mediaDetail .test.tsx, libraryModel.test.ts)
       api/{media,genres,tags,preferences}.ts   components/ui/SelectField.tsx   test/libraryFixtures.ts
       lib/{cn,queryClient}.ts   routes/{router.tsx,HomePage.tsx,NotFoundPage.tsx,router.test.tsx}
       styles/index.css   test/{setup.ts,server.ts,render.tsx,renderApp.tsx,fixtures.ts}
apps/api/   (zip 07 adds: config/constants.ts, data/common-passwords.txt, middleware/{auth,authRateLimit,originCheck,validate}.ts,
             modules/auth/{auth.routes,auth.service,auth.serializers,session.service,passwordPolicy}.ts, utils/{password,tokens}.ts,
             tests/{helpers,auth.test,security.test}.ts; packages/contracts/src/auth.ts)
             zip 11 adds: modules/{media,genres,tags}/*, utils/{ids,currentUser,prismaErrors}.ts, tests/{media,genres,mediaDatabase}.test.ts;
             packages/contracts/src/media.ts
  package.json tsconfig.json vitest.config.ts prisma.config.ts .env.example
  prisma/ schema.prisma seed.ts            (+ migrations/ created locally by owner)
  src/ app.ts server.ts
       config/{env,logger}.ts
       database/{prisma,seedGenres}.ts
       middleware/{requestContext,rateLimit,errorHandler}.ts
       modules/health/{health.routes,health.service}.ts
       routes/index.ts  types/express.d.ts  utils/httpErrors.ts
  tests/ globalSetup.ts setup.ts health.test.ts errors.test.ts env.test.ts database.test.ts
```

Created locally by owner, not in zips: `apps/api/.env`, `node_modules/`, `package-lock.json`, `apps/api/prisma/migrations/`, `apps/api/src/generated/`.

**Implemented and verified by owner:** `GET /api/v1/health`, error envelope, request ids, helmet/CORS/global rate limit, env validation, genre seed. **Everything else in the docs is still planned.**

## 7. Environment facts

See "Current state". External services: PostgreSQL + Mailpit via Docker (no account needed). **Cloudinary account** is needed at Stage 3 (not yet created). Production email provider chosen at Stage 8.

## 8. Next actions

1. **Owner (in progress at handoff):** apply the newest zip 15 (`mythoshelf-15-fix-library-tests (1).zip` if two copies exist) and run `npm run db:up` then `npm run typecheck && npm test && npm run lint`. Original text: apply zip 14 (web only, no install, no migration) and run `npm run typecheck && npm test && npm run lint`, then click through the app (commands in the chat). Zip 13 (search fix) result is still unseen: paste it too. Still unseen from earlier: the **web** test summary and `lint` output for zips 09-11.
2. **Owner, one open question (S18):** the form currently offers all five statuses. You said "ongoing or completed, that's it". Keep all five (recommended: Planned makes a watchlist) or only two?
3. **Agent (new), after the owner pastes green output and clicked through:** mark Stage 2 verified; plan Stage 3 (poster upload with Cloudinary: plan and questions, no code; the owner needs a Cloudinary account).
4. Owner optional: replace the stopgap common-password list; answer the check questions of lessons 01-08; run `npm run format` once; paste `git ls-files | grep -E '(^|/)(\.env|generated|node_modules)'` (should print nothing).

## 9. Known issues / notes

- `docs/PRD.md` still says "Project Name: To be decided". Name is **MythoShelf**; PRD left untouched on purpose.
- Installed versions: `docs/DEPENDENCIES.md` is the source of truth (api, contracts, web, root tools). Only `eslint-plugin-react-hooks` is unrecorded.
- Lessons learned about this toolchain: (a) latest majors move fast (MSW 3, Vite 8, TypeScript 6, ESLint 10, Vitest 5): read current docs before writing library code; (b) the first `npm install -w <new workspace>` may need a second run (lockfile didn't know the workspace); (c) a lockfile can keep an old transitive version despite `overrides`: use `npm update <pkg>`.
- Prisma 8 (release candidate) exists; we stay on Prisma 7 (see DEPENDENCIES.md).
- Owner's shell sometimes shows a Python `(.venv)`. Irrelevant to this Node project.

- Session lessons (second agent): (a) give every zip a **unique name**, never reuse one: the Mac saves a second download as `name (1).zip` and the old file gets applied; (b) a failing test can be a wrong fake server: check the real route and the shared Zod schema before blaming the app (zip 15: preferences are `data` itself, not `data.preferences`); (c) TanStack Query re-uses cached pages, so "went back" must be asserted on the URL, not on a network call; cache updates reach React a moment later, so use `waitFor`; (d) replies like "all green" with no output are recorded as owner-reported, never VERIFIED; (e) `P1001 can't reach database` means Docker/Postgres is not running (`npm run db:up`), not a code bug; (f) Postgres `NO ACTION` still failed a user delete, Prisma `contains` does not escape `%`/`_`: both were found only by running tests.

## 10. Change log

| Zip | Date | Summary |
|---|---|---|
| `mythoshelf-00-planning.zip` | 2026-11-27 | Planning package: architecture, schema, API spec, security, plan, setup, decisions, status, env-check script |
| `mythoshelf-01-stage0a-api-foundation.zip` | 2026-11-27 | Stage 0A: monorepo config, contracts package, Express API skeleton, Prisma 7 schema (User, Genre), Docker Compose, health endpoint, genre seed, tests; docs updated; decisions D1–D5 resolved |
| `mythoshelf-02-learning-notes.zip` | 2026-11-27 | Teaching mode recorded in status.md; Lesson 01 (how frontend/backend/database/API/Docker/npm fit together); Stage 0A marked verified |
| `mythoshelf-03-dependency-fix.zip` | 2026-11-27 | `npm audit` triage (effect override, rejected `--force`), `@types/node` aligned to 22, new `docs/DEPENDENCIES.md`, Lesson 02, README/SETUP/SECURITY/API/DB/ARCHITECTURE/DECISIONS/PLAN synced with reality (Stage 0A verified) |
| `mythoshelf-04-stage0b-web-foundation.zip` | 2026-11-27 | Stage 0B: web app foundation + tests, ESLint react rules, Lesson 03, docs synced (DEPENDENCIES root versions, SETUP, ARCHITECTURE, PLAN, DECISIONS, README) |
| `mythoshelf-05-stage0b-verified.zip` | 2026-11-28 | Stage 0B verified from owner's output; real web versions recorded; MSW 3 fix (`onUnhandledFrame`) captured in `apps/web/src/test/setup.ts`; SECURITY §9a, SETUP troubleshooting, DECISIONS, PLAN, ARCHITECTURE, README synced |
| `mythoshelf-06-handoff.zip` | 2026-11-28 | Handoff: briefing section in status.md (verified vs unverified, past mistakes, owner's standing requests), stale lines fixed (0A audit note, daily routine, sandbox note), `docs/HANDOFF_PROMPT.md`, README link; next Stage 1 zip is number 07 |
| `mythoshelf-07-stage1-auth-core.zip` | 2026-11-28 | Stage 1 API core (UNVERIFIED): contracts (`auth.ts`, `LibraryView`, `INVALID_TOKEN`), Prisma models UserSession/UserPreference/PasswordResetToken/EmailVerificationToken, argon2id hashing, DB sessions in an HttpOnly cookie, Origin + CSRF-token checks, register/login/logout/me, login and sign-up rate limits, session purge, tests, docs sync (decisions S1-S8), Lesson 04 part 1, Lesson 03 MSW fix |
| `mythoshelf-08-stage1-recovery-account.zip` | 2026-11-29 | Stage 1 API recovery and account (UNVERIFIED): mailer (nodemailer, Mailpit), verify-email, resend-verification, forgot/reset password, `PATCH /users/me`, password change, preferences GET/PATCH, account deletion, token purge, rate limits, tests, Lesson 05 |
| `mythoshelf-09-stage1-web-auth.zip` | 2026-11-29 | Stage 1 web (UNVERIFIED): API client sends the CSRF header and reacts to 401, session cache + route guards, login/register/forgot/reset/verify screens, verification banner, toasts, profile edit, settings (change password, delete account), auth-aware shell, tests (MSW), decisions S10-S14, Lesson 06 |
| `mythoshelf-10-show-password-toggle.zip` | 2026-11-29 | Show/hide eye button on password fields (`TextField`), tests; Stage 1 recorded as owner-reported working |
| `mythoshelf-11-stage2-api-library.zip` | 2026-11-30 | Stage 2 API (UNVERIFIED): contracts `media.ts`, Prisma models Media/MediaGenre/Tag/MediaTag, genres (GET, POST), tags (GET), media CRUD + list (paging, 5 sorts, type/status/genre/tag filters, search), ownership scoping, tests (media, genres/tags, DB constraints), decisions S15-S20, Lesson 07. Migration `media` is made by the owner with `--create-only` plus a raw-SQL block |
| `mythoshelf-12-fix-genre-link-cascade.zip` | 2026-11-30 | Fix (UNVERIFIED): `MediaGenre.genre` is `Cascade` (zip 11's `NoAction` made deleting a user with custom-genre titles fail); new migration `genre_link_cascade` made by the owner; DB tests updated; S19 and Lesson 07 corrected |
| `mythoshelf-13-fix-search-wildcards.zip` | 2026-11-30 | Fix (UNVERIFIED): search text is escaped for LIKE (`utils/search.ts`); a lone backslash no longer errors; tests added; SECURITY and Lesson 07 updated. Zip 12 verified by owner output: migration applied, 174/175 API tests passed |
| `mythoshelf-14-stage2-web-library.zip` | 2026-11-30 | Stage 2 web (UNVERIFIED): Library page (search, type/status/genre/tag filters, sort, paging, grid/list with saved preference), add/edit form (genre picker with custom genres, tag input, custom type name for Other), detail page with two-step delete, nav item, API wrappers, tests, decisions S21-S23, Lesson 08 |
| `mythoshelf-15-fix-library-tests.zip` | 2026-11-30 | Test-only fix (UNVERIFIED): library tests: the paging test asserted on a cached page (no refetch); the view-toggle test faked a wrong response shape (`data` is the preferences object itself), so the app correctly rolled back. Owner output for zip 14: web 95 of 97 passed, those 2 failed; API tests could not start because the database container was not running |
| `mythoshelf-16-handoff-2.zip` | 2026-11-30 | Second handoff: `docs/HANDOFF_PROMPT.md` rewritten, status.md briefing updated (verified vs unverified, session lessons), no code |
