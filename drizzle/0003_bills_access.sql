
REVOKE ALL ON "obligations", "reminders" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "obligations" TO "authenticated";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "reminders" TO "authenticated";--> statement-breakpoint

GRANT UPDATE ("obligation_id") ON "transactions" TO "authenticated";--> statement-breakpoint

-- A private bucket where each user can only reach the folder named after them.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('bills', 'bills', false, 4194304, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;--> statement-breakpoint
CREATE POLICY "bills_read_own" ON storage.objects FOR SELECT TO "authenticated"
USING (bucket_id = 'bills' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);--> statement-breakpoint
CREATE POLICY "bills_add_own" ON storage.objects FOR INSERT TO "authenticated"
WITH CHECK (bucket_id = 'bills' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);--> statement-breakpoint
CREATE POLICY "bills_delete_own" ON storage.objects FOR DELETE TO "authenticated"
USING (bucket_id = 'bills' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
