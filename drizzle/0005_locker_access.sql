REVOKE ALL ON "vaults", "vault_items" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "vaults", "vault_items" TO "authenticated";--> statement-breakpoint

-- People can delete what they wrote. Still nobody can edit it.
GRANT DELETE ON "inputs" TO "authenticated";
