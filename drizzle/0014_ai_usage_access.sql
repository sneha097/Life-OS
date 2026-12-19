-- Only the server counts AI requests. Signed-in users can't see or reset them.
REVOKE ALL ON "ai_usage" FROM "anon", "authenticated";
