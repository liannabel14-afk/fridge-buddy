import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// drizzle-kit 不会自己读 .env.local，这里读一下（线上直接用环境变量）
if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
