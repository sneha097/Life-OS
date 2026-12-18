REVOKE ALL ON "settings", "note_vectors" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "settings" TO "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "note_vectors" TO "authenticated";
