CREATE TYPE "public"."input_kind" AS ENUM('message', 'file');--> statement-breakpoint
CREATE TYPE "public"."obligation_kind" AS ENUM('bill', 'task');--> statement-breakpoint
CREATE TYPE "public"."obligation_status" AS ENUM('pending', 'done');--> statement-breakpoint
CREATE TABLE "obligations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source_input_id" uuid NOT NULL,
	"kind" "obligation_kind" NOT NULL,
	"title" text NOT NULL,
	"amount_paise" bigint,
	"due_on" date NOT NULL,
	"due_time" time(0),
	"status" "obligation_status" DEFAULT 'pending' NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "obligations_user_id_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "obligations_amount_positive" CHECK ("obligations"."amount_paise" > 0),
	CONSTRAINT "obligations_done_at_matches_status" CHECK (("obligations"."status" = 'done') = ("obligations"."done_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "obligations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "reminders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"obligation_id" uuid NOT NULL,
	"remind_at" timestamp with time zone NOT NULL,
	"queued_at" timestamp with time zone,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reminders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inputs" ADD COLUMN "kind" "input_kind" DEFAULT 'message' NOT NULL;--> statement-breakpoint
ALTER TABLE "inputs" ADD COLUMN "file_path" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "obligation_id" uuid;--> statement-breakpoint
ALTER TABLE "obligations" ADD CONSTRAINT "obligations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "obligations" ADD CONSTRAINT "obligations_input_fk" FOREIGN KEY ("user_id","source_input_id") REFERENCES "public"."inputs"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_obligation_fk" FOREIGN KEY ("user_id","obligation_id") REFERENCES "public"."obligations"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "obligations_user_due_idx" ON "obligations" USING btree ("user_id","status","due_on");--> statement-breakpoint
CREATE INDEX "obligations_source_input_idx" ON "obligations" USING btree ("source_input_id");--> statement-breakpoint
CREATE INDEX "reminders_waiting_idx" ON "reminders" USING btree ("remind_at") WHERE "reminders"."handled_at" is null;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_obligation_fk" FOREIGN KEY ("user_id","obligation_id") REFERENCES "public"."obligations"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_obligation_key" ON "transactions" USING btree ("obligation_id");--> statement-breakpoint
CREATE POLICY "obligations_own_rows" ON "obligations" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "reminders_own_rows" ON "reminders" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));