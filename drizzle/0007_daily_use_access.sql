REVOKE ALL ON "push_subscriptions" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "push_subscriptions" TO "authenticated";--> statement-breakpoint

-- Changing the passphrase replaces the locked key.
GRANT UPDATE ON "vaults" TO "authenticated";
