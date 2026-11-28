import { prisma } from "../src/database/prisma";
import { seedGenres } from "../src/database/seedGenres";

async function main() {
  const result = await seedGenres(prisma);
  console.log(`Genres seeded: ${result.created} created, ${result.existing} already present.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
