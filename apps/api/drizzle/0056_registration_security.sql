CREATE TABLE "registration_events" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"ip_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registration_proof_uses" (
	"jti_hash" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "registration_events_ip_created_idx" ON "registration_events" USING btree ("ip_hash","created_at");--> statement-breakpoint
CREATE INDEX "registration_events_created_idx" ON "registration_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "registration_proof_uses_expires_idx" ON "registration_proof_uses" USING btree ("expires_at");