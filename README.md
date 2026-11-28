# MythoShelf

A personal entertainment library for movies, TV shows, anime, manga and manhwa, with optional, privacy-first social discovery.

**Status:** Stage 0A (API) complete and verified; Stage 0B (web foundation) complete. See [`status.md`](status.md) for exactly where the project stands, and [`docs/SETUP.md`](docs/SETUP.md) to run it.

## Docs

- [`status.md`](status.md): current state and agent handoff
- [`docs/PRD.md`](docs/PRD.md): product requirements
- [`docs/MASTER_PROMPT.md`](docs/MASTER_PROMPT.md): implementation methodology
- [`docs/DECISIONS.md`](docs/DECISIONS.md): open decisions and defaults
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md)
- [`docs/API_SPECIFICATION.md`](docs/API_SPECIFICATION.md)
- [`docs/SECURITY.md`](docs/SECURITY.md)
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- [`docs/SETUP.md`](docs/SETUP.md)
- [`docs/DEPENDENCIES.md`](docs/DEPENDENCIES.md): installed versions and security policy
- [`docs/learning/`](docs/learning/): lessons written for the owner
- [`docs/HANDOFF_PROMPT.md`](docs/HANDOFF_PROMPT.md): prompt + bundle instructions for switching AI agents

Runnable today: the API skeleton with `GET /api/v1/health`, and a web app that shows live API/database status (`npm run dev:api` + `npm run dev:web`, see `docs/SETUP.md`).
