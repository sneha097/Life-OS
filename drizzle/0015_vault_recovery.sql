ALTER TABLE "vaults" ADD COLUMN "recovery_wrapped_key" text;--> statement-breakpoint
ALTER TABLE "vaults" ADD COLUMN "recovery_iv" text;--> statement-breakpoint
ALTER TABLE "vaults" ADD COLUMN "recovery_sealed_key" text;