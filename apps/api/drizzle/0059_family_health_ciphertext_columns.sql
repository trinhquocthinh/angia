ALTER TABLE "as_needed_doses" DROP CONSTRAINT "as_needed_doses_quantity_valid";--> statement-breakpoint
ALTER TABLE "as_needed_doses" DROP CONSTRAINT "as_needed_doses_unit_length";--> statement-breakpoint
ALTER TABLE "consent_invitations" DROP CONSTRAINT "consent_invitations_name_valid";--> statement-breakpoint
ALTER TABLE "dose_confirmations" DROP CONSTRAINT "dose_confirmations_name_length";--> statement-breakpoint
ALTER TABLE "exercise_notes" DROP CONSTRAINT "exercise_notes_prescriber_source_valid";--> statement-breakpoint
ALTER TABLE "exercise_notes" DROP CONSTRAINT "exercise_notes_name_length";--> statement-breakpoint
ALTER TABLE "exercise_notes" DROP CONSTRAINT "exercise_notes_prescriber_length";--> statement-breakpoint
ALTER TABLE "exercise_notes" DROP CONSTRAINT "exercise_notes_note_length";--> statement-breakpoint
ALTER TABLE "health_profiles" DROP CONSTRAINT "health_profiles_confirmed_receipt_complete";--> statement-breakpoint
ALTER TABLE "measurements" DROP CONSTRAINT "measurements_blood_pressure_valid";--> statement-breakpoint
ALTER TABLE "measurements" DROP CONSTRAINT "measurements_blood_glucose_valid";--> statement-breakpoint
ALTER TABLE "medication_courses" DROP CONSTRAINT "medication_courses_quantity_valid";--> statement-breakpoint
ALTER TABLE "medication_courses" DROP CONSTRAINT "medication_courses_user_interval_valid";--> statement-breakpoint
ALTER TABLE "pain_entries" DROP CONSTRAINT "pain_entries_level_range";--> statement-breakpoint
ALTER TABLE "pain_entries" DROP CONSTRAINT "pain_entries_note_length";--> statement-breakpoint
ALTER TABLE "pain_issues" DROP CONSTRAINT "pain_issues_side_valid";--> statement-breakpoint
ALTER TABLE "pain_issues" DROP CONSTRAINT "pain_issues_title_length";--> statement-breakpoint
ALTER TABLE "prescription_items" DROP CONSTRAINT "prescription_items_total_positive";--> statement-breakpoint
ALTER TABLE "prescription_items" DROP CONSTRAINT "prescription_items_quantity_valid";--> statement-breakpoint
ALTER TABLE "prescription_items" DROP CONSTRAINT "prescription_items_min_interval_valid";--> statement-breakpoint
ALTER TABLE "reminders" DROP CONSTRAINT "reminders_medications_nonempty";--> statement-breakpoint
ALTER TABLE "source_documents" DROP CONSTRAINT "source_documents_image_complete";--> statement-breakpoint
ALTER TABLE "temperature_readings" DROP CONSTRAINT "temperature_readings_celsius_range";--> statement-breakpoint
DROP INDEX "pain_issues_tracking_region_unique";--> statement-breakpoint
ALTER TABLE "as_needed_doses" ALTER COLUMN "quantity" SET DATA TYPE text USING "quantity"::text;--> statement-breakpoint
ALTER TABLE "extractions" ALTER COLUMN "payload" SET DATA TYPE text USING "payload"::text;--> statement-breakpoint
ALTER TABLE "health_profiles" ALTER COLUMN "birth_year" SET DATA TYPE text USING "birth_year"::text;--> statement-breakpoint
ALTER TABLE "measurements" ALTER COLUMN "systolic" SET DATA TYPE text USING "systolic"::text;--> statement-breakpoint
ALTER TABLE "measurements" ALTER COLUMN "diastolic" SET DATA TYPE text USING "diastolic"::text;--> statement-breakpoint
ALTER TABLE "measurements" ALTER COLUMN "pulse" SET DATA TYPE text USING "pulse"::text;--> statement-breakpoint
ALTER TABLE "measurements" ALTER COLUMN "glucose_value" SET DATA TYPE text USING "glucose_value"::text;--> statement-breakpoint
ALTER TABLE "medication_courses" ALTER COLUMN "quantity_per_dose" SET DATA TYPE text USING "quantity_per_dose"::text;--> statement-breakpoint
ALTER TABLE "pain_entries" ALTER COLUMN "level" SET DATA TYPE text USING "level"::text;--> statement-breakpoint
ALTER TABLE "prescription_items" ALTER COLUMN "quantity_per_dose" SET DATA TYPE text USING "quantity_per_dose"::text;--> statement-breakpoint
ALTER TABLE "prescription_items" ALTER COLUMN "total_quantity" SET DATA TYPE text USING "total_quantity"::text;--> statement-breakpoint
ALTER TABLE "reminders" ALTER COLUMN "medications" SET DATA TYPE text USING "medications"::text;--> statement-breakpoint
ALTER TABLE "temperature_readings" ALTER COLUMN "celsius" SET DATA TYPE text USING "celsius"::text;--> statement-breakpoint
ALTER TABLE "pain_issues" ADD COLUMN "location_hmac" text;--> statement-breakpoint
UPDATE "pain_issues" SET "location_hmac" = "region" || ':' || "side" WHERE "location_hmac" IS NULL;--> statement-breakpoint
ALTER TABLE "pain_issues" ALTER COLUMN "location_hmac" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "pain_issues_tracking_region_unique" ON "pain_issues" USING btree ("health_profile_id","location_hmac") WHERE "pain_issues"."status" = 'tracking';--> statement-breakpoint
ALTER TABLE "health_profiles" ADD CONSTRAINT "health_profiles_confirmed_receipt_complete" CHECK ("health_profiles"."consent_status" <> 'confirmed' OR COALESCE((
        "health_profiles"."consent_confirmed_at" IS NOT NULL
        AND "health_profiles"."consent_basis" IS NOT NULL
        AND "health_profiles"."consent_respondent_name" IS NOT NULL
        AND btrim("health_profiles"."consent_respondent_name") <> ''
        AND (
          ("health_profiles"."consent_source" = 'invitation' AND "health_profiles"."consent_confirmed_by" IS NULL)
          OR ("health_profiles"."consent_source" = 'main_attested' AND "health_profiles"."consent_confirmed_by" IS NOT NULL)
          OR ("health_profiles"."consent_source" = 'self' AND "health_profiles"."consent_confirmed_by" IS NOT NULL AND "health_profiles"."consent_basis" = 'self')
        )
      ), false));--> statement-breakpoint
ALTER TABLE "medication_courses" ADD CONSTRAINT "medication_courses_quantity_valid" CHECK ("medication_courses"."quantity_per_dose" IS NOT NULL OR "medication_courses"."source" = 'prescription');--> statement-breakpoint
ALTER TABLE "medication_courses" ADD CONSTRAINT "medication_courses_user_interval_valid" CHECK ("medication_courses"."user_interval_text" IS NULL OR ("medication_courses"."slots" = ARRAY['as_needed']::text[] AND "medication_courses"."prescription_item_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_quantity_valid" CHECK ("prescription_items"."quantity_per_dose" IS NOT NULL OR "prescription_items"."external_use" OR "prescription_items"."slots" = ARRAY['as_needed']::text[]);--> statement-breakpoint
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_min_interval_valid" CHECK ("prescription_items"."min_interval_text" IS NULL OR "prescription_items"."slots" = ARRAY['as_needed']::text[]);--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_image_complete" CHECK (("source_documents"."image_key" IS NULL AND "source_documents"."image_sha256" IS NULL)
        OR ("source_documents"."image_key" IS NOT NULL
          AND char_length(btrim("source_documents"."image_key")) > 0
          AND "source_documents"."image_key" = btrim("source_documents"."image_key")
          AND (("source_documents"."status" = 'uploaded' AND "source_documents"."image_sha256" IS NULL)
            OR COALESCE("source_documents"."image_sha256" ~ '^(hmac1\.)?[0-9a-f]{64}$', false))));--> statement-breakpoint
-- Trigger giám hộ hỗ trợ cả birth_year plaintext tiền-cutover ('^[0-9]{4}$') lẫn bản mã '^enc1\.'.
CREATE OR REPLACE FUNCTION public.validate_profile_guardians(profile_id uuid, require_guardian boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE p record; guardian record; total integer; linked boolean; eligible boolean; allow_clear boolean;
BEGIN
  SELECT * INTO p FROM public.health_profiles WHERE id = profile_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  linked := EXISTS (SELECT 1 FROM public.accounts WHERE health_profile_id = p.id);
  allow_clear := current_setting('app.allow_clear_guardians', true) = p.id::text;
  SELECT count(*) INTO total FROM public.profile_guardians WHERE health_profile_id = p.id;
  IF p.birth_year ~ '^[0-9]{4}$' THEN
    eligible := (extract(year FROM now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::int - p.birth_year::int < 18) AND NOT linked;
  ELSIF p.birth_year ~ '^enc1\.' THEN
    eligible := NOT linked AND NOT COALESCE(allow_clear, false);
  ELSE
    eligible := false;
  END IF;
  IF total > 2 OR (total > 0 AND NOT eligible) OR (require_guardian AND eligible AND total = 0) THEN
    RAISE EXCEPTION 'Hồ sơ cần từ một đến hai người giám hộ hợp lệ' USING ERRCODE = '23514';
  END IF;
  -- Ghi phiên bản hàng: snapshot cũ phải lỗi serialization thay vì bỏ sót tư cách mới.
  FOR guardian IN SELECT account_id FROM public.profile_guardians WHERE health_profile_id = p.id ORDER BY account_id
  LOOP
    UPDATE public.accounts SET id = id WHERE id = guardian.account_id;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.profile_guardians g LEFT JOIN public.accounts a ON a.id = g.account_id
    WHERE g.health_profile_id = p.id AND (g.family_id <> p.family_id OR a.family_id IS DISTINCT FROM p.family_id
      OR a.family_role IS DISTINCT FROM 'main' OR a.id IS NULL)) THEN
    RAISE EXCEPTION 'Người giám hộ phải là main cùng nhà' USING ERRCODE = '23514';
  END IF;
END $$;