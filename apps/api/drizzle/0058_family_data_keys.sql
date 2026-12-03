CREATE TABLE "family_data_keys" (
	"family_id" uuid NOT NULL,
	"dek_version" smallint NOT NULL,
	"state" text DEFAULT 'active' NOT NULL,
	"wrapping_mode" text DEFAULT 'server_kek_v1' NOT NULL,
	"kek_id" text NOT NULL,
	"wrapped_dek" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rotated_at" timestamp with time zone,
	CONSTRAINT "family_data_keys_family_id_dek_version_pk" PRIMARY KEY("family_id","dek_version"),
	CONSTRAINT "family_data_keys_dek_version_valid" CHECK ("family_data_keys"."dek_version" >= 1),
	CONSTRAINT "family_data_keys_state_valid" CHECK ("family_data_keys"."state" IN ('active', 'decrypt_only', 'retired')),
	CONSTRAINT "family_data_keys_wrapping_mode_valid" CHECK ("family_data_keys"."wrapping_mode" IN ('server_kek_v1', 'member_wrapped_v2')),
	CONSTRAINT "family_data_keys_kek_id_valid" CHECK (btrim("family_data_keys"."kek_id") <> ''),
	CONSTRAINT "family_data_keys_wrapped_dek_valid" CHECK (("family_data_keys"."wrapping_mode" = 'server_kek_v1' AND octet_length("family_data_keys"."wrapped_dek") = 60) OR ("family_data_keys"."wrapping_mode" = 'member_wrapped_v2' AND octet_length("family_data_keys"."wrapped_dek") > 0))
);
--> statement-breakpoint
ALTER TABLE "family_data_keys" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "family_data_keys" ADD CONSTRAINT "family_data_keys_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "family_data_keys_active_unique" ON "family_data_keys" USING btree ("family_id") WHERE "family_data_keys"."state" = 'active';--> statement-breakpoint
CREATE POLICY "family_isolation_policy" ON "family_data_keys" AS PERMISSIVE FOR ALL TO public USING (family_id = NULLIF(current_setting('app.family_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "self_read_only_insert" ON "family_data_keys" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (NULLIF(current_setting('app.self_profile_id', true), '') IS NULL);--> statement-breakpoint
CREATE POLICY "self_read_only_update" ON "family_data_keys" AS RESTRICTIVE FOR UPDATE TO public USING (NULLIF(current_setting('app.self_profile_id', true), '') IS NULL) WITH CHECK (NULLIF(current_setting('app.self_profile_id', true), '') IS NULL);--> statement-breakpoint
CREATE POLICY "self_read_only_delete" ON "family_data_keys" AS RESTRICTIVE FOR DELETE TO public USING (NULLIF(current_setting('app.self_profile_id', true), '') IS NULL);--> statement-breakpoint
-- Tech Spec §11.1 (SPEC-086/087): role app chỉ SELECT, INSERT; cấm UPDATE/DELETE/TRUNCATE phòng SQLi mất khoá.
DO $$
DECLARE app_role text := current_user || '_app';
BEGIN
  EXECUTE format('REVOKE ALL ON public.family_data_keys FROM %I', app_role);
  EXECUTE format('GRANT SELECT, INSERT ON public.family_data_keys TO %I', app_role);
END $$;
--> statement-breakpoint
-- Role quản trị khoá (<owner>_key_admin): NOLOGIN NOBYPASSRLS, tách khỏi _app, dùng cho ops:rotate-kek / ops:rotate-dek.
DO $$
DECLARE key_role text := current_user || '_key_admin';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = key_role) THEN
    EXECUTE format('CREATE ROLE %I NOLOGIN NOBYPASSRLS', key_role);
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = key_role AND rolcanlogin) THEN
    EXECUTE format('ALTER ROLE %I NOLOGIN', key_role);
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = key_role AND (rolsuper OR rolbypassrls)) THEN
    RAISE EXCEPTION 'Role % không được SUPERUSER/BYPASSRLS', key_role;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_auth_members m
    JOIN pg_roles r ON r.oid = m.roleid
    JOIN pg_roles u ON u.oid = m.member
    WHERE r.rolname = key_role AND u.rolname = current_user
      AND m.set_option AND NOT m.inherit_option
  ) THEN
    EXECUTE format('GRANT %I TO %I WITH INHERIT FALSE, SET TRUE', key_role, current_user);
  END IF;
  EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', key_role);
  EXECUTE format('GRANT SELECT ON public.families TO %I', key_role);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE (state, kek_id, wrapped_dek, rotated_at) ON public.family_data_keys TO %I', key_role);
  EXECUTE format('GRANT SELECT, UPDATE (kek_id, wrapped_key) ON public.data_exports TO %I', key_role);
END $$;
--> statement-breakpoint
-- TC-954 (BR-080, 0051): cấp SELECT cho <owner>_data_export kèm policy RESTRICTIVE theo cửa sổ 7 ngày.
DO $$
DECLARE job_role text := current_user || '_data_export';
BEGIN
  EXECUTE format('GRANT SELECT ON public.family_data_keys TO %I', job_role);
  EXECUTE 'DROP POLICY IF EXISTS data_export_window_only ON public.family_data_keys';
  EXECUTE format($f$CREATE POLICY data_export_window_only ON public.family_data_keys
    AS RESTRICTIVE FOR ALL TO %I
    USING (EXISTS (SELECT 1 FROM public.removed_member_windows w
      WHERE w.family_id = family_data_keys.family_id
        AND w.health_profile_id IS NOT NULL))$f$, job_role);
END $$;
