# Lesson 07: The library data model, ownership and safe lists

*Builds on Lessons 01 and 04-05. Status: the code is written but **not yet verified**; run the tests and read them next to this text. Everything here is SQL ideas you already know from your DB course, applied to a real product.*

## 1. The tables, as a picture

```
User 1 ──< Media >──< MediaGenre >── Genre      (Genre.ownerId NULL = predefined, else one user's)
              │
              └──< MediaTag >── Tag ──> User     (a tag belongs to one user)
```

- **One-to-many** (`User 1 ─< Media`): a title row has a `userId` column (a **foreign key**).
- **Many-to-many** (`Media >─< Genre`): a title has several genres and a genre has many titles, so we need a third table, a **join table** (`MediaGenre`). Its primary key is the pair `(mediaId, genreId)`, so the same pair cannot be stored twice. Same idea as an association table in a Java/JPA `@ManyToMany`.
- Two users who both add "Frieren" have **two independent rows** (PRD principle): your rating is yours.

## 2. Ownership: the rule behind every query

Authentication (Lesson 04) told us *who you are*. **Authorization** here means: *you may touch only your rows.* Every function in `media.service.ts` starts from the `userId` of the session:

```ts
prisma.media.findFirst({ where: { id, userId } })      // not just { id }
```

If we only wrote `{ id }`, anyone logged in could read anyone's title by guessing an id. That bug has a name: **IDOR / BOLA** (insecure direct object reference / broken object-level authorization), and it is the most common serious bug in real APIs. Python analogy: `Media.objects.get(id=id)` versus `Media.objects.get(id=id, user=request.user)`.

Two details a senior cares about:
1. **404, not 403.** "Forbidden" tells a stranger the id exists. We answer 404 for "not yours", "does not exist" and "not even a UUID", so ids cannot be probed.
2. **`userId` never comes from the request body.** The create schema is `.strict()`, so `{"userId": "..."}` is a 400 (mass assignment, Lesson 04). Tests: `ownership: nobody touches another user's titles`.

## 3. Foreign keys and what happens on delete

`onDelete` decides what the database does to child rows:

| Action | Meaning | Where we use it |
|---|---|---|
| `Cascade` | delete the children too | User → Media, Media → MediaGenre/MediaTag, User → Tag |
| `Cascade` (links) | deleting a genre removes only its `MediaGenre` links, never the titles | MediaGenre → Genre |
| `Restrict` / `NoAction` | refuse to delete the parent while children exist | not used here (see the story below) |

**A real bug, found by your test run (a story worth remembering).** I first wrote `NoAction` on `MediaGenre → Genre` and *reasoned* that it would let a whole account be deleted: "the check happens at the end of the statement, after the titles cascade away". Your `npm test` output proved me wrong: deleting a user whose titles use their own custom genre failed with `Foreign key constraint violated: MediaGenre_genreId_fkey`, and since the failing test left rows behind, every later test failed in `beforeEach`. Likely reason (my explanation, not verified): PostgreSQL runs each cascade action as its own internal statement, so the genre was checked before the titles' links were gone. Lessons:

1. **Reasoning about database behaviour is not evidence; a test is.** The test was written *for* this exact case, so it did its job.
2. **One failing helper can fail 100+ tests.** Read the *first* error in the output: all 117 failures had the same single cause.
3. **The fix:** `Cascade`. Deleting a genre now removes only its links, never a title. The rule "ask before deleting a genre that is in use" belongs in the application (the future `DELETE /genres/:id` answers 409 with a usage count unless you confirm), which is where friendly rules belong anyway.

## 4. Rules the database enforces itself

Prisma cannot express everything, so the `media` migration contains raw SQL:

```sql
CREATE UNIQUE INDEX genre_owner_name_uq ON "Genre" ("ownerId", lower("name")) WHERE "ownerId" IS NOT NULL;
ALTER TABLE "Media" ADD CONSTRAINT media_rating_range CHECK ("personalRating" IS NULL OR ("personalRating" >= 0 AND "personalRating" <= 10));
```

- **Expression index** `lower(name)`: "Action" and "action" collide. A normal unique index would treat them as different.
- **Partial index** (`WHERE ...`): predefined genres (`ownerId IS NULL`) are unique among themselves; each user's genres are unique per user. (A plain unique index treats NULLs as distinct, so it could not do the first job.)
- **CHECK constraint**: the database refuses a rating of 11 even if some future code forgets to validate.

Why validate twice (Zod in the API *and* CHECK in the database)? The API gives friendly errors; the database is the last line of defence against bugs, scripts and future code. `tests/mediaDatabase.test.ts` talks to the database directly to prove the rules exist.

## 5. Ratings: `NULL` is not `0`, and not a float

- "Unrated" and "rated 0" are different facts, so unrated is `NULL`. Statistics later (average rating) must ignore NULLs, and sorting must put them **last** (`NULLS LAST`) so unrated titles do not drown out your favourites.
- Stored as `DECIMAL(3,1)`: exact one-decimal numbers. Floats cannot represent 0.1 exactly (`0.1 + 0.2` in Python is `0.30000000000000004`). Prisma returns a `Decimal` object (decimal.js), which the serializer turns into a plain number for JSON.
- The "at most one decimal" check is `|v*10 - round(v*10)| < 1e-9`, because `8.3 * 10` is `83.00000000000001` in floating point.

## 6. Lists: paging, sorting, filtering, searching

`GET /media?type=ANIME&type=MANGA&status=COMPLETED&sort=ratingDesc&page=2&pageSize=24`

- **Paging** = `LIMIT pageSize OFFSET (page-1)*pageSize`. We cap `pageSize` at 50 so one request cannot ask for 100,000 rows.
- **Deterministic order:** every sort ends with `id` as a tie-breaker. If two titles have the same rating, without a tie-breaker PostgreSQL may order them differently on page 1 and page 2, and you would see a title twice or never. This is a classic bug.
- **Filters:** repeated values (`type=A&type=B`) mean "any of"; different filters combine with **AND**.
- **Search** is `title ILIKE '%q%'` OR genre name OR tag name, via Prisma `contains` with `mode: "insensitive"`. `%` and `_` are wildcards in `LIKE`, and **Prisma does not escape them** (your first test run proved it: searching `%` returned every title; the docs I read did not say either way, which is why I wrote a test). `utils/search.ts` puts a backslash in front of `%`, `_` and `\`. This is the same family of bug as SQL injection: user text must never be allowed to act as *syntax* of the query language it is placed in.
- **Unknown query parameters are a 400.** A typo like `ratingMin=5` silently ignored would show the wrong list and nobody would notice.
- `OFFSET` gets slow for huge offsets (the database still walks the skipped rows). For a personal library that is fine; the alternative, *keyset pagination*, is for feeds with millions of rows.

## 7. Small design choices worth noticing

- **Tags are created by name while saving a title** (`tagNames`). That is done *before* the title is written, not inside its transaction: a duplicate-key error inside a PostgreSQL transaction aborts the whole transaction, so we look the tag up again instead.
- **PATCH vs PUT:** PATCH changes only the fields you send; `null` clears an optional field; `genreIds` / `tagNames` replace the whole set; an empty body is an error.
- **`updatedAt` is set by hand** on PATCH, so changing only genres still counts as an update ("recently updated" sort).
- **No dates on titles** (decision S15): the owner removed them. Fewer columns, simpler form. If statistics later need them, adding a column is one small migration.

## 8. What to read, in order

`packages/contracts/src/media.ts` → `apps/api/prisma/schema.prisma` (the new models) → the `media` migration the owner generated → `modules/media/media.service.ts` → `media.serializers.ts` → `media.routes.ts` → `tests/media.test.ts` (read the `describe` names as a spec) → `tests/mediaDatabase.test.ts`.

## 9. Try it yourself

After the tests pass, with `npm run dev:api` running and a session cookie (reuse the curl commands from Lesson 04; the CSRF token is in the register/login response):

1. Create a title with curl, then look at it in Prisma Studio (`npm run db:studio -w @mythoshelf/api`): find the `Media` row, its `MediaGenre` rows and the `personalRating` column.
2. In psql: `docker exec -it mythoshelf-db psql -U <user> -d <db> -c '\d "Media"'` (the container name `mythoshelf-db` is from Lesson 03; take user and db from `apps/api/.env`). Find the CHECK constraints and the indexes at the bottom of the output.
3. Try to break the database yourself: `UPDATE "Media" SET "personalRating" = 11;` (it should fail), then try inserting a second genre `action` in lowercase.
4. Register a second account (another curl cookie jar) and request the first account's title by id. Which status do you get, and why not 403?
5. Request `/api/v1/media?ratingMin=5` and `/api/v1/media?pageSize=500`. Read both errors.
6. Break a rule on purpose: in `media.service.ts` change `findFirst({ where: { id, userId } })` in `getMedia` to `{ where: { id } }`, run `npm test -w @mythoshelf/api`, and see which tests notice. Undo it.

## 10. Check your understanding

1. Why does a title need a `userId` column, and what could go wrong if a query filtered only by `id`?
2. Why does the API answer 404 and not 403 for someone else's title?
3. Why store a rating as `NULL` when unrated, and what happens to "sort by rating" if you stored 0 instead?
4. Why do we have both a Zod rule and a CHECK constraint for the rating?
5. Two titles have the same rating; why can paging show one of them twice if the sort has no tie-breaker?

(Answer in your own words; I'll tell you what is right, what is missing, and what a senior would add.)

## Glossary

**Foreign key**: a column pointing at another table's primary key · **Join table**: table that links two tables many-to-many · **Composite primary key**: key made of two columns · **IDOR / BOLA**: reading or changing another user's object by guessing its id · **Cascade**: delete children together with the parent · **CHECK constraint**: a rule the database enforces on a column · **Partial / expression index**: index on part of the rows / on a computed value · **Tie-breaker**: extra sort column that makes the order fixed · **OFFSET paging**: skip N rows, take M
