import "server-only";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().startsWith("postgres"),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
  // Reminders need QStash, plus phone notifications (VAPID) or email (Resend).
  // Without them, bills still show in the app.
  QSTASH_URL: z.url().optional(),
  QSTASH_TOKEN: z.string().optional(),
  QSTASH_CURRENT_SIGNING_KEY: z.string().optional(),
  QSTASH_NEXT_SIGNING_KEY: z.string().optional(),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  REMINDER_FROM_EMAIL: z.string().default("LIFE OS <onboarding@resend.dev>"),
  CRON_SECRET: z.string().optional(),
  // A shared account for visitors to look around. Without both, no demo button.
  DEMO_EMAIL: z.email().optional(),
  DEMO_PASSWORD: z.string().min(8).optional(),
  // 32 random bytes in base64. Without it, locker recovery by email is off.
  VAULT_RECOVERY_SECRET: z
    .base64()
    .refine((value) => atob(value).length === 32, "Must be 32 bytes")
    .optional(),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  AI_MODEL: z.string().min(1).default("gemini-3.1-flash-lite"),
  EMBEDDING_MODEL: z.string().min(1).default("gemini-embedding-001"),
});

let cached: z.infer<typeof envSchema> | undefined;

/** Read on first use, so `next build` works without secrets. */
export function serverEnv() {
  if (!cached) {
    const result = envSchema.safeParse(withoutBlanks(process.env));
    if (!result.success) {
      const names = result.error.issues.map((issue) => issue.path.join("."));
      throw new Error(
        `Missing or invalid environment variables: ${names.join(", ")}`,
      );
    }
    cached = result.data;
  }
  return cached;
}

/** "KEY=" in .env.local means "not set", not "set to nothing". */
function withoutBlanks(env: NodeJS.ProcessEnv) {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value));
}
