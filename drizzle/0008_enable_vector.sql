-- Search by meaning. Supabase keeps extensions in their own schema, and the
-- next migration needs to find the vector type there.
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;--> statement-breakpoint
SET search_path TO "$user", public, extensions;
