# Lesson 01: How the pieces of a real product fit together

*Written for: a final-year CS student who knows Python/Java/C/SQL but hasn't shipped a product yet.*
*Goal: after this lesson, every folder and command from Stage 0A should make sense.*

---

## 1. From "program" to "product"

At university, a program is one process you run: `python main.py`, it reads input, prints output, exits.

A **product** (Instagram, Netflix, MythoShelf) is **several programs running at the same time, talking to each other over a network**. Each does one job:

```
┌─────────────┐   HTTP requests    ┌──────────────┐    SQL     ┌─────────────┐
│  FRONTEND   │ ─────────────────▶ │   BACKEND    │ ─────────▶ │  DATABASE   │
│ (browser)   │ ◀───────────────── │ (API server) │ ◀───────── │ (PostgreSQL)│
└─────────────┘   JSON responses   └──────┬───────┘            └─────────────┘
 what the user sees                       │ talks to 3rd parties
                                          ▼
                                   Cloudinary (images), email service…
```

| Piece | Where it runs | Its job | Our tools | Status |
|---|---|---|---|---|
| **Frontend** | On the *user's* device, inside the browser | Show screens, react to clicks | React, TypeScript, Vite, Tailwind | Stage 0B (next) |
| **Backend / API** | On a *server* (your Mac for now) | Business rules, security, talking to the DB | Node.js, Express, TypeScript | ✅ skeleton built |
| **Database** | On a server | Store data permanently | PostgreSQL (in Docker) | ✅ running |

**Why not just have the browser talk to the database directly?** Because the browser belongs to the *user*, and users can't be trusted. Anyone can open DevTools, read your JavaScript, change it, and send any request they like. Rules like "you may only edit **your own** movies" must be enforced on a machine *you* control. That's the backend's real purpose, and it's why the project's rule says "never rely on frontend checks for security".

> **Mental model:** the frontend is a *polite request form*. The backend is the *clerk behind the glass* who checks ID and decides.

---

## 2. What is an API?

**API = Application Programming Interface**: the agreed menu of requests the backend accepts. For web products it's usually **REST over HTTP + JSON**.

An HTTP request has a **method** (what to do), a **URL** (on what), and sometimes a **body** (data):

| Method | Meaning | Example (planned) |
|---|---|---|
| GET | read | `GET /api/v1/media` → list my titles |
| POST | create | `POST /api/v1/media` + JSON body → add a title |
| PATCH | partially update | `PATCH /api/v1/media/42` |
| DELETE | delete | `DELETE /api/v1/media/42` |

A response has a **status code** + JSON. Codes you should know: `200 OK`, `201 Created`, `204 No Content`, `400 Bad request`, `401 Not logged in`, `403 Forbidden`, `404 Not found`, `429 Too many requests`, `500 Server bug`.

Try the one endpoint that exists (with `npm run dev:api` running):

```bash
curl -i http://localhost:4000/api/v1/health
```

`-i` shows headers. You'll see `HTTP/1.1 200 OK`, an `X-Request-Id`, security headers added by helmet, and the JSON body `{"data":{"status":"ok","db":"up"}}`.

Our **API specification** (`docs/API_SPECIFICATION.md`) is the written contract. Frontend and backend teams can work in parallel because they agree on this contract first. In our repo the shared `packages/contracts` folder holds the *code version* of the contract.

---

## 3. The backend: Node.js, Express, TypeScript

- **Node.js** is a *runtime*: it runs JavaScript outside the browser, the way `python` runs `.py` files or `java` runs bytecode.
- **Express** is a *framework*: it handles the boring parts of HTTP (listening on a port, parsing requests, routing URLs to functions). Same role as **Flask/FastAPI** (Python) or **Spring Boot** (Java).
- **TypeScript** is JavaScript + static types (like Java's). Your editor and `npm run typecheck` catch mistakes before the program runs.
  - *Important twist:* TypeScript types **disappear at runtime**. They can't protect you from a user sending garbage JSON. That's why we also use **Zod**, which checks data *at runtime*. Types = checks while you write code; Zod = checks on real incoming data.

### Middleware: a conveyor belt

Look at `apps/api/src/app.ts`. Every request passes through a **chain of functions**, in order:

```
request → requestContext (give it an id, start a timer)
        → helmet        (add security headers)
        → cors          (is this browser origin allowed?)
        → rateLimit     (is this client spamming us?)
        → express.json  (parse the body into an object; reject if > 100 KB or invalid)
        → your routes   (/api/v1/health …)
        → routeNotFound (nobody handled it → 404)
        → errorHandler  (something threw → turn it into a clean JSON error)
```

Each function has the shape `(req, res, next)`: do some work, then call `next()` to pass the request along (or end the request early). This is the same idea as Java **servlet filters** or Flask's `before_request`. **Order matters**: the error handler must come last so it can catch everything above it.

### Layers: keep jobs separate

In `src/modules/health/` there are two files:
- `health.routes.ts`: *thin*. Knows about HTTP (status codes, JSON). No logic.
- `health.service.ts`: the actual work ("is the DB up?"). Knows nothing about HTTP.

This is **separation of concerns**. Later, `media.service.ts` will hold rules like "only the owner may edit", and can be tested without any HTTP at all.

### One place for errors

`errorHandler.ts` is the *only* place errors become responses. Known problems (`AppError`) get a clear message. Unknown bugs get logged in full **for us** but the user only sees "Something went wrong". Why? Error messages can leak secrets (SQL, file paths, passwords). The test `hides internal details of unexpected errors` proves it.

### Async in 30 seconds

Node runs your code on one thread but never *waits* idly: when you do `await prisma.$queryRaw(...)` (a network call to the DB), Node serves other requests meanwhile. Same idea as Python's `asyncio`. Rule of thumb: anything touching the network or disk is `async` and gets `await`.

---

## 4. The database layer: PostgreSQL, Prisma, migrations

You already know SQL, so **PostgreSQL** is familiar: it's a database *server* that listens on port **5432**; our API connects to it over TCP.

**Prisma** is an **ORM** (Object-Relational Mapper), like **SQLAlchemy** (Python) or **Hibernate/JPA** (Java). Instead of writing

```sql
SELECT id FROM "Genre" WHERE "ownerId" IS NULL AND lower(name) = 'action';
```

you write

```ts
db.genre.findFirst({ where: { ownerId: null, name: { equals: "Action", mode: "insensitive" } } })
```

Benefits: typed results, no string-concatenated SQL (which is how **SQL injection** happens; Prisma sends values separately from the query text).

### `schema.prisma` is the single source of truth

Open `apps/api/prisma/schema.prisma`. It describes tables (`model User`), columns, relations and defaults. From it Prisma:
1. generates the typed client (`npm run db:generate` → `src/generated/prisma`, git-ignored because it can be regenerated), and
2. generates **migrations**.

### Migrations: git for your database

You can't "just edit the table": the production database has real data. A **migration** is a small, versioned SQL script that moves the database from state N to N+1. Look at `apps/api/prisma/migrations/<timestamp>_init/migration.sql`: that's the SQL Prisma wrote from your schema (`CREATE TABLE "User" ...`). Commit these files; anyone (or any server) can rebuild the exact same database by replaying them in order (`prisma migrate deploy`).

Rule: **never edit a migration that was already applied**; add a new one.

### The seed

`seedGenres.ts` inserts the 18 predefined genres. It's **idempotent** (safe to run twice): it checks before inserting. Idempotency is a core backend idea: operations that may be retried (deploys, double-clicks, network retries) must not corrupt data.

---

## 5. Docker, explained properly

**Problem:** "It works on my machine." Postgres on your Mac vs. a friend's Windows PC vs. the production server: different versions, different configs.

**Docker** runs programs in isolated, lightweight **containers** that carry their own filesystem and dependencies.

| Docker term | Analogy | In our project |
|---|---|---|
| **Image** | A *class* / a frozen recipe + files | `postgres:16-alpine`, downloaded from Docker Hub |
| **Container** | An *object*: a running instance of an image | `mythoshelf-db` |
| **Volume** | A hard drive that outlives the container | `mythoshelf_pgdata` holds your DB files |
| **Port mapping** | A door from your Mac into the container | `127.0.0.1:5432 → container 5432` (only your own machine can knock) |
| **Docker Compose** | A file describing *several* containers together | `docker-compose.yml` (db + mailpit) |

Why it's great for us: one command (`npm run db:up`) gives every developer *identical* Postgres 16, and `docker compose down -v` wipes it for a fresh start. Containers can be thrown away; **volumes keep the data** until you delete them on purpose.

`docker/postgres/init/01-create-test-db.sql` is run by Postgres on first start to create a second database, `mythoshelf_test`, for automated tests. Tests wipe data, so they must **never** share a database with your real data. `globalSetup.ts` even refuses to run if the URL doesn't look like a test DB. That's a guard rail against a very expensive mistake.

**Mailpit** is a fake email server: when we build "forgot password", emails land in its web inbox (http://localhost:8025) instead of being sent to real people.

---

## 6. npm, package.json, node_modules, workspaces

If you know `pip`/`requirements.txt`/venv, here's the mapping:

| Python | JavaScript/Node |
|---|---|
| `pip install requests` | `npm install express` |
| `requirements.txt` | `package.json` (declares dependencies) |
| pinned versions via `pip freeze` | `package-lock.json` (exact versions; **commit it**) |
| `.venv/` folder | `node_modules/` (per-project, automatic; **never commit**; rebuild with `npm install`) |
| `python script.py` | `npm run <script>` (scripts live in `package.json`) |

**Workspaces / monorepo:** our repo has several packages (`apps/api`, `packages/contracts`, later `apps/web`) in one git repository, installed together. The API imports `@mythoshelf/contracts` as if it were a normal library, but npm just links the local folder. One source of truth for enums and error shapes, used by both sides.

**Dev dependencies (`-D`)** are tools used while building (TypeScript, Vitest, ESLint) that don't ship to production.

---

## 7. Configuration and secrets: `.env`

Never hard-code passwords or URLs. Programs read **environment variables**; locally they're loaded from `apps/api/.env`. Why:
- Same code runs in dev, test and production with different settings.
- Secrets stay out of git (`.gitignore` blocks `.env`; `.env.example` is committed with fake values as documentation).

`src/config/env.ts` validates them at startup with Zod and **fails fast** with a readable message if something's missing. A crash at boot beats a mysterious bug at 2 a.m.

---

## 8. Quality tools

| Tool | Question it answers | Command |
|---|---|---|
| **TypeScript** | Do my types line up? | `npm run typecheck` |
| **ESLint** | Any suspicious code patterns? (we ban `any`) | `npm run lint` |
| **Prettier** | Is formatting consistent? | `npm run format` |
| **Vitest + Supertest** | Does the app *behave* correctly? Supertest fakes HTTP requests against our app, no real server needed | `npm test` |

A test is a small program asserting expected behaviour (`expect(res.status).toBe(200)`). They let you change code later and instantly learn if you broke something, which is the whole reason Rule 6 says "don't break existing features".

---

## 9. Try it yourself (15 minutes)

1. **See the containers:** `docker ps`. Find `mythoshelf-db` and the port mapping.
2. **Run SQL against the real DB** (you have no local `psql`; use the one inside the container):
   ```bash
   docker exec -it mythoshelf-db psql -U mythoshelf -d mythoshelf -c 'SELECT name FROM "Genre" ORDER BY name LIMIT 5;'
   ```
3. **Browse visually:** `npm run db:studio -w @mythoshelf/api` and open the `Genre` and `User` tables.
4. **Read the generated SQL:** open `apps/api/prisma/migrations/*/migration.sql` and compare each `CREATE TABLE` with `schema.prisma`.
5. **Break it on purpose:** with `npm run dev:api` running, do `docker stop mythoshelf-db`, then `curl -i http://localhost:4000/api/v1/health`. Expect **503** with `"db":"down"`. Restart with `docker start mythoshelf-db`, curl again, back to 200. *This is exactly how monitoring systems detect outages.*
6. **Trigger an error envelope:** `curl -i http://localhost:4000/api/v1/nope` → 404 in our standard JSON shape with a `requestId`.
7. **Read the code in this order:** `server.ts` → `app.ts` → `modules/health/*` → `middleware/errorHandler.ts` → `tests/errors.test.ts`.

## 10. Check your understanding

1. Why can't the React app talk straight to PostgreSQL?
2. TypeScript already has types, so why do we also use Zod?
3. What's the difference between a Docker *image*, *container* and *volume*? Which one holds your genres?
4. Why do we commit `package-lock.json` and migrations but not `node_modules` or `.env`?
5. Why must `errorHandler` be registered *last* in `app.ts`?

(Answer them in your own words in the chat. I'll tell you what's right, what's missing, and what a senior would add.)

## Glossary

**API**: the menu of requests a server accepts · **REST**: style of API using URLs + HTTP methods · **JSON**: text format for data (`{"a":1}`) · **Middleware**: function in the request pipeline · **ORM**: maps tables ↔ objects · **Migration**: versioned DB change script · **Idempotent**: safe to repeat · **Container/Image/Volume**: see §5 · **Monorepo**: many packages, one repo · **Env var**: external configuration value · **Seed**: initial data inserted by a script
