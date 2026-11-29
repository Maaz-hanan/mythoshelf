-- DropForeignKey
ALTER TABLE "MediaGenre" DROP CONSTRAINT "MediaGenre_genreId_fkey";

-- AddForeignKey
ALTER TABLE "MediaGenre" ADD CONSTRAINT "MediaGenre_genreId_fkey" FOREIGN KEY ("genreId") REFERENCES "Genre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
