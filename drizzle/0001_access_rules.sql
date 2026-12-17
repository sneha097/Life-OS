-- Table privileges sit underneath row-level security.
-- Logged-out visitors get nothing. Signed-in users get only what the app needs,
-- and nobody can edit an input: it is the evidence behind every record.

REVOKE ALL ON "inputs", "extractions", "entities", "transactions" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT ON "inputs" TO "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "extractions" TO "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "entities" TO "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "transactions" TO "authenticated";