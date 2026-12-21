-- Locker passkeys: people add and remove their own, and never edit them.
REVOKE ALL ON "vault_passkeys" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "vault_passkeys" TO "authenticated";--> statement-breakpoint

-- Family tables. Logged-out visitors get nothing. Joining, leaving and invites
-- go through the server, so signed-in users can only read who is in their
-- family, and read and write its notes and bills.
REVOKE ALL ON "families", "family_members", "family_invites", "family_notes", "family_bills" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT ON "families", "family_members" TO "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "family_notes", "family_bills" TO "authenticated";--> statement-breakpoint

-- The signed-in person's family. It runs with the table owner's rights, so the
-- rule on family_members can use it without checking itself in a loop.
CREATE FUNCTION public.my_family_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT family_id FROM public.family_members WHERE user_id = (SELECT auth.uid()) $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.my_family_id() FROM PUBLIC, "anon";--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.my_family_id() TO "authenticated";--> statement-breakpoint

CREATE POLICY "families_read_own" ON "families" FOR SELECT TO "authenticated"
USING (id = (SELECT public.my_family_id()));--> statement-breakpoint
CREATE POLICY "family_members_read_own" ON "family_members" FOR SELECT TO "authenticated"
USING (family_id = (SELECT public.my_family_id()));--> statement-breakpoint
CREATE POLICY "family_notes_members" ON "family_notes" FOR ALL TO "authenticated"
USING (family_id = (SELECT public.my_family_id()))
WITH CHECK (family_id = (SELECT public.my_family_id()));--> statement-breakpoint
CREATE POLICY "family_bills_members" ON "family_bills" FOR ALL TO "authenticated"
USING (family_id = (SELECT public.my_family_id()))
WITH CHECK (family_id = (SELECT public.my_family_id()));
