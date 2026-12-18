ALTER TYPE "public"."obligation_kind" ADD VALUE 'renewal';--> statement-breakpoint
ALTER TYPE "public"."transaction_kind" ADD VALUE 'owe';--> statement-breakpoint
CREATE TABLE "note_vectors" (
	"input_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"embedding" vector(768) NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "note_vectors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"smart_search" boolean DEFAULT false NOT NULL,
	"morning_summary" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_kind_direction";--> statement-breakpoint
ALTER TABLE "note_vectors" ADD CONSTRAINT "note_vectors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_vectors" ADD CONSTRAINT "note_vectors_input_fk" FOREIGN KEY ("user_id","input_id") REFERENCES "public"."inputs"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "note_vectors_embedding_idx" ON "note_vectors" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_kind_direction" CHECK (("transactions"."kind" in ('expense', 'lend') and "transactions"."direction" = 'out')
        or ("transactions"."kind" in ('income', 'borrow') and "transactions"."direction" = 'in')
        or "transactions"."kind"::text in ('repay', 'owe'));--> statement-breakpoint
CREATE POLICY "note_vectors_own_rows" ON "note_vectors" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "settings_own_rows" ON "settings" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));