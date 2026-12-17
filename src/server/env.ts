import "server-only";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().startsWith("postgres"),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().min(1).default("gemini-3.1-flash-lite"),
});

let cached: z.infer<typeof envSchema> | undefined;

/** Read on first use, so `next build` works without secrets. */
export function serverEnv() {
  if (!cached) {
    const result = envSchema.safeParse(process.env);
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
