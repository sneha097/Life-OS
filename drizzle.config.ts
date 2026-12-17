import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: CI and `drizzle-kit generate` don't need one.
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_MIGRATION_URL ?? "" },
  // Supabase already owns the anon, authenticated and service_role roles.
  casing: "snake_case",
  entities: { roles: { provider: "supabase" } },
});
