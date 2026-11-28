import "dotenv/config";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** Runs once before all tests: makes sure the TEST database has the latest migrations. */
export default function setup() {
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) {
    throw new Error("TEST_DATABASE_URL is not set in apps/api/.env (see .env.example).");
  }

  // Safety: tests wipe tables, so never let them point at the development database.
  const dbName = new URL(testUrl).pathname;
  if (testUrl === process.env.DATABASE_URL || !/test/i.test(dbName)) {
    throw new Error(
      "Refusing to run tests: TEST_DATABASE_URL must be a different database whose name contains 'test'.",
    );
  }

  execSync("npx prisma migrate deploy", {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testUrl },
  });
}
