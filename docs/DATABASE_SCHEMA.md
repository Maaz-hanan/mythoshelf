# Database Schema

> **Status: DESIGN + PROGRESS.** Migrations `init` (0A), `auth` (Stage 1) and `media` (Stage 2, zip 11) exist on the owner's machine; §9 says what is implemented. The Prisma code below is a design sketch and will be finalised (and may be adjusted) in Stage 0A/1/2 as models are introduced. Models are added to `schema.prisma` **stage by stage**, not all at once.

## 1. Design principles

1. **User-owned media.** `Media` belongs to one user. Two users who both add "Frieren" have two independent rows (own poster, rating, notes, progress, source). No global title table.
2. **Private by default.** Visibility columns default to `PRIVATE`.
3. **Referential integrity in the database**, not only in code: foreign keys, unique constraints, CHECK constraints.
4. **UUID primary keys** (random). Never used as share tokens.
5. **Deliberate delete rules** (§5).
6. **Indexes** match the queries in `API_SPECIFICATION.md` (§4).

## 2. Entity overview

```
User ─┬─< UserSession
      ├─< PasswordResetToken / EmailVerificationToken
      ├─1 UserPreference
      ├─< Media ─┬─1 MediaProgress
      │          ├─< KeyMoment
      │          ├─< Soundtrack
      │          ├─< MediaGenre >─ Genre (global when ownerId NULL, else user-owned)
      │          ├─< MediaTag   >─ Tag   (user-owned)
      │          └─< CollectionItem >─ Collection
      ├─< Collection ─┬─< Like (user × collection)
      │               └─< Bookmark (user × collection)
      ├─< Follow (follower → following, both Users)
      ├─< Share ──▶ Media | Collection
      ├─< ActivityEvent (private)
      └─< PendingAssetDeletion (internal)
```

## 3. Prisma design sketch

```prisma
// ───────── Enums ─────────
enum Visibility { PRIVATE PUBLIC }
enum MediaType  { MOVIE TV_SHOW ANIME MANGA MANHWA OTHER }
enum MediaStatus { PLANNED IN_PROGRESS ON_HOLD COMPLETED DROPPED }   // label adapts to MediaType in the UI
enum SoundtrackPlatform { YOUTUBE SPOTIFY APPLE_MUSIC OTHER }
enum ShareResourceType { MEDIA COLLECTION }
enum LibraryView { GRID LIST }
enum ActivityType { MEDIA_ADDED MEDIA_UPDATED PROGRESS_UPDATED STATUS_CHANGED MEDIA_COMPLETED COLLECTION_CREATED COLLECTION_UPDATED }

// ───────── Identity ─────────
model User {
  id                      String     @id @default(uuid()) @db.Uuid
  username                String     @unique            // stored lowercase, [a-z0-9_]{3,30}
  email                   String     @unique            // stored lowercase
  emailVerifiedAt         DateTime?
  passwordHash            String                        // argon2id
  displayName             String
  bio                     String?
  avatarUrl               String?
  avatarProviderAssetId   String?
  profileVisibility       Visibility @default(PRIVATE)
  createdAt               DateTime   @default(now())
  updatedAt               DateTime   @updatedAt
  // relations omitted for brevity
}

model UserPreference {
  userId             String      @id @db.Uuid
  showPosters        Boolean     @default(true)
  defaultLibraryView LibraryView @default(GRID)
  dashboardWidgets   Json?                      // ordered list + hidden widgets
  publicStatsEnabled Boolean     @default(false)
  user               User        @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model UserSession {
  id         String    @id @default(uuid()) @db.Uuid
  userId     String    @db.Uuid
  tokenHash  String    @unique                      // sha256(cookie token)
  csrfToken  String                                 // random, per session
  userAgent  String?                                // truncated
  createdAt  DateTime  @default(now())
  lastSeenAt DateTime  @default(now())
  expiresAt  DateTime
  revokedAt  DateTime?
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
  @@index([expiresAt])
}

model PasswordResetToken {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @db.Uuid
  tokenHash String    @unique
  expiresAt DateTime                                // ~1 hour
  usedAt    DateTime?
  createdAt DateTime  @default(now())
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
}

model EmailVerificationToken {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @db.Uuid
  email     String                                  // the address being verified
  tokenHash String    @unique
  expiresAt DateTime                                // ~24 hours
  usedAt    DateTime?
  createdAt DateTime  @default(now())
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
}

// ───────── Library ─────────
model Media {
  id                     String       @id @default(uuid()) @db.Uuid
  userId                 String       @db.Uuid
  title                  String
  mediaType              MediaType
  customTypeLabel        String?                    // only when mediaType = OTHER (D4)
  description            String?
  releaseYear            Int?                       // CHECK 1888..2100
  personalRating         Decimal?     @db.Decimal(3, 1) // CHECK 0..10; NULL = unrated (never 0 by default)
  status                 MediaStatus  @default(PLANNED)
  sourceUrl              String?
  posterUrl              String?
  posterProviderAssetId  String?
  personalNotes          String?
  dateStarted            DateTime?    @db.Date
  dateCompleted          DateTime?    @db.Date      // CHECK >= dateStarted when both set
  createdAt              DateTime     @default(now())
  updatedAt              DateTime     @updatedAt

  user        User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  progress    MediaProgress?
  moments     KeyMoment[]
  soundtracks Soundtrack[]
  genres      MediaGenre[]
  tags        MediaTag[]
  collections CollectionItem[]
  shares      Share[]

  @@unique([id, userId])                            // target for composite FKs (CollectionItem)
  @@index([userId, createdAt(sort: Desc)])
  @@index([userId, updatedAt(sort: Desc)])
  @@index([userId, mediaType])
  @@index([userId, status])
  @@index([userId, dateCompleted(sort: Desc)])
  // plus a trigram or tsvector index on title (added in Stage 6, raw SQL)
}

model Genre {
  id        String   @id @default(uuid()) @db.Uuid
  name      String
  ownerId   String?  @db.Uuid                       // NULL = predefined/global genre
  createdAt DateTime @default(now())
  owner     User?    @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  media     MediaGenre[]
  // Uniqueness (raw SQL in migration, because NULLs are distinct in a normal unique index):
  //   CREATE UNIQUE INDEX genre_global_name_uq ON "Genre"(lower(name)) WHERE "ownerId" IS NULL;
  //   CREATE UNIQUE INDEX genre_owner_name_uq  ON "Genre"("ownerId", lower(name)) WHERE "ownerId" IS NOT NULL;
  @@index([ownerId])
}

model MediaGenre {
  mediaId String @db.Uuid
  genreId String @db.Uuid
  media   Media  @relation(fields: [mediaId], references: [id], onDelete: Cascade)
  genre   Genre  @relation(fields: [genreId], references: [id], onDelete: Restrict)  // see §5
  @@id([mediaId, genreId])
  @@index([genreId])
}

model Tag {
  id        String   @id @default(uuid()) @db.Uuid
  userId    String   @db.Uuid
  name      String                                   // case-insensitive unique per user (raw SQL: lower(name))
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  media     MediaTag[]
  @@index([userId])
}

model MediaTag {
  mediaId String @db.Uuid
  tagId   String @db.Uuid
  media   Media  @relation(fields: [mediaId], references: [id], onDelete: Cascade)
  tag     Tag    @relation(fields: [tagId], references: [id], onDelete: Cascade)
  @@id([mediaId, tagId])
  @@index([tagId])
}

model MediaProgress {
  id               String   @id @default(uuid()) @db.Uuid
  mediaId          String   @unique @db.Uuid         // exactly one progress row per media
  currentSeason    Int?
  currentEpisode   Int?
  currentChapter   Int?
  totalSeasons     Int?                              // NULL = unknown (never inferred)
  totalEpisodes    Int?
  totalChapters    Int?
  watchedPercent   Int?                              // movies only; CHECK 0..100
  // previous values, so a mistaken update can be undone
  prevSeason       Int?
  prevEpisode      Int?
  prevChapter      Int?
  updatedAt        DateTime @updatedAt
  media            Media    @relation(fields: [mediaId], references: [id], onDelete: Cascade)
  // CHECKs: all numbers >= 0; currentX <= totalX when both set
}

model KeyMoment {
  id              String   @id @default(uuid()) @db.Uuid
  mediaId         String   @db.Uuid
  title           String
  description     String?
  seasonNumber    Int?
  episodeNumber   Int?
  timestampSeconds Int?                              // displayed as mm:ss or hh:mm:ss
  chapterNumber   Int?
  pageNumber      Int?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  media           Media    @relation(fields: [mediaId], references: [id], onDelete: Cascade)
  @@index([mediaId, createdAt])
}

model Soundtrack {
  id           String             @id @default(uuid()) @db.Uuid
  mediaId      String             @db.Uuid
  title        String
  artist       String?
  platform     SoundtrackPlatform
  externalUrl  String
  personalNote String?
  createdAt    DateTime           @default(now())
  updatedAt    DateTime           @updatedAt
  media        Media              @relation(fields: [mediaId], references: [id], onDelete: Cascade)
  @@index([mediaId])
}

// ───────── Collections ─────────
model Collection {
  id                     String     @id @default(uuid()) @db.Uuid
  userId                 String     @db.Uuid
  name                   String
  description            String?
  coverImageUrl          String?
  coverProviderAssetId   String?
  visibility             Visibility @default(PRIVATE)
  createdAt              DateTime   @default(now())
  updatedAt              DateTime   @updatedAt
  user       User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  items      CollectionItem[]
  likes      Like[]
  bookmarks  Bookmark[]
  shares     Share[]
  @@unique([id, userId])
  @@index([userId, updatedAt(sort: Desc)])
  @@index([visibility, updatedAt(sort: Desc)])      // Discover
}

model CollectionItem {
  id           String     @id @default(uuid()) @db.Uuid
  collectionId String     @db.Uuid
  mediaId      String     @db.Uuid
  userId       String     @db.Uuid                    // denormalised on purpose (see §6)
  position     Int
  addedAt      DateTime   @default(now())
  // Composite FKs: the DB itself rejects mixing two users' data.
  collection   Collection @relation(fields: [collectionId, userId], references: [id, userId], onDelete: Cascade)
  media        Media      @relation(fields: [mediaId, userId],      references: [id, userId], onDelete: Cascade)
  @@unique([collectionId, mediaId])                  // a title appears once per collection
  @@index([collectionId, position])                  // ordering (renumbered in a transaction)
  @@index([mediaId])
}

// ───────── Social ─────────
model Follow {
  id          String   @id @default(uuid()) @db.Uuid
  followerId  String   @db.Uuid
  followingId String   @db.Uuid
  createdAt   DateTime @default(now())
  follower    User     @relation("Following", fields: [followerId],  references: [id], onDelete: Cascade)
  following   User     @relation("Followers", fields: [followingId], references: [id], onDelete: Cascade)
  @@unique([followerId, followingId])
  @@index([followingId])
  // CHECK ("followerId" <> "followingId")
}

model Like {
  id           String     @id @default(uuid()) @db.Uuid
  userId       String     @db.Uuid
  collectionId String     @db.Uuid
  createdAt    DateTime   @default(now())
  user         User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  collection   Collection @relation(fields: [collectionId], references: [id], onDelete: Cascade)
  @@unique([userId, collectionId])
  @@index([collectionId])
}

model Bookmark {            // same shape as Like
  id           String     @id @default(uuid()) @db.Uuid
  userId       String     @db.Uuid
  collectionId String     @db.Uuid
  createdAt    DateTime   @default(now())
  user         User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  collection   Collection @relation(fields: [collectionId], references: [id], onDelete: Cascade)
  @@unique([userId, collectionId])
  @@index([collectionId])
}

model Share {
  id                String            @id @default(uuid()) @db.Uuid
  ownerId           String            @db.Uuid
  resourceType      ShareResourceType
  mediaId           String?           @db.Uuid
  collectionId      String?           @db.Uuid
  tokenHash         String            @unique        // sha256 of the 256-bit random token
  visibilityOptions Json                             // which optional fields the link reveals
  expiresAt         DateTime?
  revokedAt         DateTime?
  createdAt         DateTime          @default(now())
  owner             User              @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  media             Media?            @relation(fields: [mediaId], references: [id], onDelete: Cascade)
  collection        Collection?       @relation(fields: [collectionId], references: [id], onDelete: Cascade)
  @@index([ownerId])
  @@index([mediaId])
  @@index([collectionId])
  // CHECK: (resourceType='MEDIA' AND mediaId IS NOT NULL AND collectionId IS NULL)
  //     OR (resourceType='COLLECTION' AND collectionId IS NOT NULL AND mediaId IS NULL)
  // Service layer additionally verifies the owner owns the target resource.
}

// ───────── Internal ─────────
model ActivityEvent {          // PRIVATE: feeds the owner's dashboard only; never used by Discover
  id           String       @id @default(uuid()) @db.Uuid
  userId       String       @db.Uuid
  type         ActivityType
  mediaId      String?      @db.Uuid                 // ON DELETE SET NULL: history survives deletion
  collectionId String?      @db.Uuid
  metadata     Json?                                 // e.g. {title, from, to}; snapshot of the title text
  createdAt    DateTime     @default(now())
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId, createdAt(sort: Desc)])
}

model PendingAssetDeletion {   // retry queue when Cloudinary deletion fails
  id              String   @id @default(uuid()) @db.Uuid
  providerAssetId String   @unique
  attempts        Int      @default(0)
  createdAt       DateTime @default(now())
}
```

## 4. Indexes and the queries they serve

| Index | Query |
|---|---|
| `Media(userId, createdAt desc)` | Library "recently added", dashboard recent titles |
| `Media(userId, updatedAt desc)` | "Recently updated" |
| `Media(userId, mediaType)` / `(userId, status)` | Type and status filters, stats |
| `Media(userId, dateCompleted desc)` | "Recently completed", completion trends |
| `Media.title` trigram/tsvector (Stage 6) | Title search (`ILIKE '%q%'` accelerated) |
| `MediaGenre(genreId)`, `MediaTag(tagId)` | Filter by genre/tag, favourite-genre stats |
| `CollectionItem(collectionId, position)` | Ordered collection contents |
| `CollectionItem(mediaId)` | "Collections containing this title" |
| `Collection(visibility, updatedAt desc)` | Discover feeds |
| `Follow(followingId)` and unique `(followerId, followingId)` | Followers / following lists, feed |
| `Like(collectionId)`, `Bookmark(collectionId)` | Like counts, popularity ranking |
| `Share(tokenHash)` unique | Share-link lookup |
| `ActivityEvent(userId, createdAt desc)` | Dashboard activity |

Rating note: Prisma returns `Decimal` as an object/string; serializers convert to `number | null`. `NULL` rating stays `null`, never `0`.

## 5. Deletion and referential-integrity rules

| Action | Result | Reason |
|---|---|---|
| Delete **media** | Cascades to its progress, moments, soundtracks, genre/tag links, **collection items** and shares. Collections themselves remain. Cloudinary poster deleted. | Collection survives; the title is simply gone from it. API warns if the title is in collections or has active shares. |
| Delete **collection** | Cascades to its items, likes, bookmarks, shares. **Media is untouched.** | PRD §5.2 |
| Delete **tag** | Removes `MediaTag` links only | |
| Delete **user genre** | `MediaGenre` is `Restrict`: API removes the links in a transaction (after telling the user how many titles use it), then deletes the genre | Prevents silent loss; explicit confirmation |
| Predefined genres | Cannot be deleted by users (`ownerId IS NULL`) | |
| Delete **account** | Single transaction deleting the `User` row cascades to everything the user owns (media, collections, tags, sessions, follows, likes, bookmarks, shares, activity, preferences). Likes/follows the user gave elsewhere vanish; content others created is never affected. Asset IDs are collected **before** the transaction, then deleted from Cloudinary after commit (failures → `PendingAssetDeletion`). | PRD §13.2: documented deletion policy |
| Delete **media referenced by ActivityEvent** | `mediaId` set to NULL; metadata snapshot keeps the title | History readable after deletion |

## 6. Why `CollectionItem` has a `userId`

The business rule "you can only put **your own** media into **your own** collection" is a security rule. Checking it only in service code means one forgotten check becomes a data leak. With `userId` on the join row and **composite foreign keys** `(collectionId, userId) → Collection(id, userId)` and `(mediaId, userId) → Media(id, userId)`, PostgreSQL itself rejects a row whose collection and media have different owners. The cost is one redundant column; the benefit is a guarantee that survives bugs.

Rules we still enforce in service code (and test): genre must be global or owned by the same user; tag must belong to the same user; share target must belong to the sharer.

## 7. Validation rules that complement the schema (Zod + CHECK)

- Rating: 0–10, one decimal place; `null` allowed.
- `sourceUrl`/`externalUrl`: parsed with `URL`, scheme allow-list (`https`, and `http` allowed but flagged), max 2048 chars, no credentials in URL, no `javascript:`/`data:`/`file:`/`vbscript:`.
- `customTypeLabel` only when `mediaType = OTHER`.
- Progress fields allowed per type:

| MediaType | Allowed progress fields |
|---|---|
| MOVIE | `watchedPercent` |
| TV_SHOW, ANIME | `currentSeason`, `currentEpisode`, `totalSeasons`, `totalEpisodes` |
| MANGA, MANHWA | `currentChapter`, `totalChapters` |
| OTHER | all except `watchedPercent` |

Submitting a disallowed field → 400 (not silently ignored).

- Key moment fields allowed per type: TV/Anime: season, episode, timestamp; Manga/Manhwa: chapter, page; Movie: timestamp; Other: all.
- Status automation (proposed, confirmed in Stage 4): first positive progress on `PLANNED` → `IN_PROGRESS`; reaching a **known** total → `COMPLETED` and `dateCompleted` set if empty; progress on `ON_HOLD`/`DROPPED` → `IN_PROGRESS`. Responses say when status changed. Totals are never inferred.

## 8. Seed data

Predefined genres (global): Action, Adventure, Comedy, Drama, Fantasy, Horror, Mystery, Romance, Sci-Fi, Thriller, Slice of Life, Psychological (+ a few more such as Animation, Crime, Documentary, Historical, Sports, Supernatural). Seeded idempotently. Demo data, if ever added, lives in a separate dev-only script and is clearly labelled.

## 9. Implemented vs planned

| Model | Introduced in | State |
|---|---|---|
| User (full columns), Genre (no case-insensitive unique index yet) | **Stage 0A** | **Implemented, verified by owner (Stage 0A)** |
| UserSession, UserPreference (3 columns; `dashboardWidgets` comes in Stage 5), PasswordResetToken, EmailVerificationToken | Stage 1 (zip 07, migration `auth`) | Migrated by the owner (zip 07 reported green). Token tables are used from zip 08 |
| Media, MediaGenre, Tag, MediaTag; Genre partial unique indexes, Tag unique index and Media CHECK constraints (raw SQL appended to the `media` migration, made with `--create-only`) | Stage 2 (zip 11) | Written, **UNVERIFIED**. Differences from the sketch above: no `dateStarted`/`dateCompleted` (decision S15), no poster columns (Stage 3), no `@@unique([id, userId])` (added in Stage 5 with the composite foreign keys), `MediaGenre.genre` is `Cascade` not `Restrict` (S19; zip 12 corrected an earlier wrong `NoAction`, migration `genre_link_cascade`), no `title` search index (Stage 6). The `media` migration also adds the CHECK `customTypeLabel IS NULL OR mediaType = 'OTHER'` |
| PendingAssetDeletion | Stage 3 | Planned |
| MediaProgress, KeyMoment, Soundtrack | Stage 4 | Planned |
| Collection, CollectionItem, ActivityEvent | Stage 5 | Planned |
| Follow, Like, Bookmark, Share | Stage 7 | Planned |
