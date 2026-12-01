ALTER TABLE "accounts" DROP CONSTRAINT "accounts_deleted_anonymized";--> statement-breakpoint
ALTER TABLE "push_subscriptions" DROP CONSTRAINT "push_subscriptions_auth_method_valid";--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_auth_method_valid";--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "google_subject" text;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_google_subject_unique" UNIQUE("google_subject");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_deleted_anonymized" CHECK ("accounts"."deleted_at" IS NULL OR ("accounts"."username_normalized" IS NULL AND "accounts"."email" IS NULL AND "accounts"."pending_email" IS NULL AND "accounts"."oidc_subject" IS NULL AND "accounts"."google_subject" IS NULL AND "accounts"."family_id" IS NULL AND "accounts"."health_profile_id" IS NULL AND "accounts"."onboarding_completed_at" IS NULL AND "accounts"."display_name" = '' AND NOT "accounts"."is_system_admin"));--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_auth_method_valid" CHECK ("push_subscriptions"."auth_method" IN ('local', 'oidc', 'google'));--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_auth_method_valid" CHECK ("sessions"."auth_method" IN ('local', 'oidc', 'google'));