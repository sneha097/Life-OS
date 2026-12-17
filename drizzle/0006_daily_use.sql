CREATE TYPE "public"."repeat_kind" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "push_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "obligations" ADD COLUMN "repeats" "repeat_kind";--> statement-breakpoint
ALTER TABLE "obligations" ADD COLUMN "repeat_day" integer;--> statement-breakpoint
ALTER TABLE "obligations" ADD COLUMN "previous_id" uuid;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions" USING btree ("user_id","endpoint");--> statement-breakpoint
ALTER TABLE "obligations" ADD CONSTRAINT "obligations_previous_fk" FOREIGN KEY ("user_id","previous_id") REFERENCES "public"."obligations"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "obligations_previous_key" ON "obligations" USING btree ("previous_id");--> statement-breakpoint
CREATE POLICY "push_subscriptions_own_rows" ON "push_subscriptions" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));