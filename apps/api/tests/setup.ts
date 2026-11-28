import "dotenv/config";

// Every test file runs against the TEST database, never the development one.
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) {
  throw new Error("TEST_DATABASE_URL is not set in apps/api/.env (see .env.example).");
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";
