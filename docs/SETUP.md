# Setup

> **Status:** Stage 0A (API foundation) complete and verified by the owner. Stage 0B (web foundation) complete; automated checks verified by the owner.

## Prerequisites

| Tool | Version / note |
|---|---|
| Node.js | 22 or newer (`.nvmrc` = 22) |
| npm | 10+ |
| Git | any recent |
| Docker Desktop | must be **running** (provides PostgreSQL and Mailpit) |

## First-time setup (from the project root)

```bash
cd ~/Developer/mythoshelf

# 1. Start Docker Desktop and wait until it says "running", then:
docker info > /dev/null && echo "docker OK"

# 2. Install dependencies (first time only; these commands also write package.json/package-lock.json)
npm install -D typescript eslint @eslint/js typescript-eslint eslint-config-prettier prettier
npm install -w @mythoshelf/contracts zod
npm install -w @mythoshelf/api express@5 cors helmet express-rate-limit pino zod dotenv pg @prisma/adapter-pg @prisma/client@7
npm install -D -w @mythoshelf/api tsx vitest supertest pino-pretty prisma@7 @types/node @types/express@5 @types/cors @types/supertest @types/pg

# 2b. Security + type alignment (see docs/DEPENDENCIES.md)
npm pkg set overrides.effect="^3.22.1"
npm install -D -w @mythoshelf/api @types/node@22
npm install

# 2c. Web app packages (Stage 0B)
npm install -w @mythoshelf/web react react-dom react-router @tanstack/react-query motion zod
npm install -D -w @mythoshelf/web vite @vitejs/plugin-react tailwindcss @tailwindcss/vite @types/react @types/react-dom vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event msw
npm install -D eslint-plugin-react-hooks
npm pkg set scripts.dev:web="npm run dev -w @mythoshelf/web"

# 3. Environment file (never committed)
cp apps/api/.env.example apps/api/.env

# 4. Start PostgreSQL (+ Mailpit)
npm run db:up

# 5. Create the first migration, generate the Prisma client, seed genres
npm run db:migrate -w @mythoshelf/api -- --name init
npm run db:generate -w @mythoshelf/api
npm run db:seed -w @mythoshelf/api
```

## Everyday commands

| Command | What it does |
|---|---|
| `npm run db:up` / `npm run db:down` | start / stop PostgreSQL + Mailpit |
| `npm run dev:api` | run the API with auto-reload on http://localhost:4000 |
| `npm run dev:web` | run the web app (Vite) on http://localhost:5173; **needs the API running in another terminal tab** |
| `npm run build -w @mythoshelf/web` | type-check and produce a production build in `apps/web/dist` |
| `npm test` | API tests (separate `mythoshelf_test` database) + web tests (no database needed) |
| `npm run typecheck` | TypeScript check (api, web, contracts) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier (rewrites files) |
| `npm run db:studio -w @mythoshelf/api` | browse the database in a web UI |

Health check: `curl http://localhost:4000/api/v1/health` → `{"data":{"status":"ok","db":"up"}}`

## Ports

| Service | Port |
|---|---|
| API | 4000 |
| Web (Vite; `strictPort`, fails if taken) | 5173 |
| PostgreSQL | 5432 (bound to 127.0.0.1 only) |
| Mailpit UI / SMTP | 8025 / 1025 |

## Environment variables (`apps/api/.env`)

| Variable | Purpose |
|---|---|
| `NODE_ENV`, `PORT`, `LOG_LEVEL` | runtime |
| `WEB_ORIGIN` | allowed browser origin(s), comma-separated |
| `DATABASE_URL` | development database |
| `TEST_DATABASE_URL` | test database; **must differ** from `DATABASE_URL` and contain "test" (tests refuse to run otherwise) |
| `SESSION_TTL_DAYS` | optional, default 30: absolute session lifetime |
| `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` | optional; defaults match Mailpit (`localhost:1025`). Read the emails Mailpit catches at http://localhost:8025 |
| `APP_BASE_URL` | optional; base of links in emails, defaults to the first `WEB_ORIGIN` |

Later stages add Cloudinary, session and SMTP variables.

## Daily routine

1. Open Docker Desktop, then in the project root: `npm run db:up`
2. Tab 1: `npm run dev:api`   (API on :4000)
3. Tab 2: `npm run dev:web`   (web on :5173, open it in the browser)

## Troubleshooting

- **`Port 5173 is already in use`**: another Vite is running. Stop it. We use `strictPort` on purpose because the API only allows the origin `http://localhost:5173`.
- **Web page shows "We couldn't reach the API"**: API not running, or Docker/DB down. Start `npm run dev:api` and `npm run db:up`.
- **`npm warn workspaces ... no workspace folder present` and packages missing afterwards** (seen once in Stage 0B): npm read its lockfile, which didn't know the new `apps/web` folder yet, so that command only registered the workspace. Just run the same `npm install -w ...` command a second time.
- **`ERESOLVE` peer-dependency error while installing**: copy the whole message to your AI agent; do not use `--force` or `--legacy-peer-deps` without asking.

- **`Cannot connect to the Docker daemon`**: open Docker Desktop and wait for it to finish starting.
- **`port 5432 already in use`**: another Postgres is running; stop it or change the port mapping in `docker-compose.yml`.
- **Test database missing** (`database "mythoshelf_test" does not exist`): it is only created when the Postgres volume is first created. Fix: `docker exec mythoshelf-db psql -U mythoshelf -d mythoshelf -c "CREATE DATABASE mythoshelf_test;"`
- **`Cannot find module '../generated/prisma/client'`**: run `npm run db:generate -w @mythoshelf/api`.
- **`npm audit` shows `effect` / `prisma` high severity:** make sure step 2b was run; do **not** use `npm audit fix --force` (it downgrades Prisma). See `docs/DEPENDENCIES.md`.
- **Wipe local data and start over:** `docker compose down -v` (deletes the database volume), then repeat steps 4–5.

## Deployment

Written in Stage 8.
