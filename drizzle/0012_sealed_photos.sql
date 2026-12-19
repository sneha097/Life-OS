-- Locker and diary photos, encrypted on the device. The bucket only takes
-- opaque bytes, and each user can only reach the folder named after them.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('sealed', 'sealed', false, 4194368, ARRAY['application/octet-stream'])
ON CONFLICT (id) DO NOTHING;--> statement-breakpoint
CREATE POLICY "sealed_read_own" ON storage.objects FOR SELECT TO "authenticated"
USING (bucket_id = 'sealed' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);--> statement-breakpoint
CREATE POLICY "sealed_add_own" ON storage.objects FOR INSERT TO "authenticated"
WITH CHECK (bucket_id = 'sealed' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);--> statement-breakpoint
CREATE POLICY "sealed_delete_own" ON storage.objects FOR DELETE TO "authenticated"
USING (bucket_id = 'sealed' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
