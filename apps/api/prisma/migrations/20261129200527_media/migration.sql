-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('MOVIE', 'TV_SHOW', 'ANIME', 'MANGA', 'MANHWA', 'OTHER');

-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'DROPPED');

-- CreateTable
CREATE TABLE "Media" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "mediaType" "MediaType" NOT NULL,
    "customTypeLabel" TEXT,
    "description" TEXT,
    "releaseYear" INTEGER,
    "personalRating" DECIMAL(3,1),
    "status" "MediaStatus" NOT NULL DEFAULT 'PLANNED',
    "sourceUrl" TEXT,
    "personalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaGenre" (
    "mediaId" UUID NOT NULL,
    "genreId" UUID NOT NULL,

    CONSTRAINT "MediaGenre_pkey" PRIMARY KEY ("mediaId","genreId")
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaTag" (
    "mediaId" UUID NOT NULL,
    "tagId" UUID NOT NULL,

    CONSTRAINT "MediaTag_pkey" PRIMARY KEY ("mediaId","tagId")
);

-- CreateIndex
CREATE INDEX "Media_userId_createdAt_idx" ON "Media"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Media_userId_updatedAt_idx" ON "Media"("userId", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "Media_userId_mediaType_idx" ON "Media"("userId", "mediaType");

-- CreateIndex
CREATE INDEX "Media_userId_status_idx" ON "Media"("userId", "status");

-- CreateIndex
CREATE INDEX "MediaGenre_genreId_idx" ON "MediaGenre"("genreId");

-- CreateIndex
CREATE INDEX "Tag_userId_idx" ON "Tag"("userId");

-- CreateIndex
CREATE INDEX "MediaTag_tagId_idx" ON "MediaTag"("tagId");

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaGenre" ADD CONSTRAINT "MediaGenre_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaGenre" ADD CONSTRAINT "MediaGenre_genreId_fkey" FOREIGN KEY ("genreId") REFERENCES "Genre"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tag" ADD CONSTRAINT "Tag_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaTag" ADD CONSTRAINT "MediaTag_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaTag" ADD CONSTRAINT "MediaTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules Prisma cannot express (Stage 2)
CREATE UNIQUE INDEX "genre_global_name_uq" ON "Genre" (lower("name")) WHERE "ownerId" IS NULL;
CREATE UNIQUE INDEX "genre_owner_name_uq" ON "Genre" ("ownerId", lower("name")) WHERE "ownerId" IS NOT NULL;
CREATE UNIQUE INDEX "tag_owner_name_uq" ON "Tag" ("userId", lower("name"));
ALTER TABLE "Media" ADD CONSTRAINT "media_rating_range" CHECK ("personalRating" IS NULL OR ("personalRating" >= 0 AND "personalRating" <= 10));
ALTER TABLE "Media" ADD CONSTRAINT "media_release_year_range" CHECK ("releaseYear" IS NULL OR ("releaseYear" BETWEEN 1888 AND 2100));
ALTER TABLE "Media" ADD CONSTRAINT "media_custom_label_only_other" CHECK ("customTypeLabel" IS NULL OR "mediaType" = 'OTHER');
