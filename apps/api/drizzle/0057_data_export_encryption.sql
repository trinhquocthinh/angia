ALTER TABLE "data_exports" DROP CONSTRAINT "data_exports_ready_complete";--> statement-breakpoint
ALTER TABLE "data_exports" ADD COLUMN "kek_id" text;--> statement-breakpoint
ALTER TABLE "data_exports" ADD COLUMN "wrapped_key" "bytea";--> statement-breakpoint
DELETE FROM "public"."data_exports" WHERE "status" = 'ready' AND ("kek_id" IS NULL OR "wrapped_key" IS NULL);--> statement-breakpoint
ALTER TABLE "data_exports" ADD CONSTRAINT "data_exports_ready_complete" CHECK ((("data_exports"."status" = 'ready' AND "data_exports"."object_key" IS NOT NULL AND "data_exports"."expires_at" IS NOT NULL AND "data_exports"."kek_id" IS NOT NULL AND btrim("data_exports"."kek_id") <> '' AND "data_exports"."wrapped_key" IS NOT NULL AND octet_length("data_exports"."wrapped_key") = 60) OR ("data_exports"."status" <> 'ready' AND "data_exports"."object_key" IS NULL AND "data_exports"."expires_at" IS NULL AND "data_exports"."kek_id" IS NULL AND "data_exports"."wrapped_key" IS NULL)));--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.purge_family_data_exports(request_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE target uuid;
BEGIN
  SELECT r.family_id INTO target
  FROM public.family_deletion_requests AS r
  WHERE r.id = request_id AND r.status = 'pending' AND r.execute_at <= now()
  FOR SHARE;
  IF target IS NULL THEN
    RAISE EXCEPTION 'Yêu cầu xoá nhà không còn chờ hoặc chưa đến hạn' USING ERRCODE = '55000';
  END IF;
  DELETE FROM public.data_exports AS e
  WHERE EXISTS (SELECT 1 FROM public.accounts AS a WHERE a.id = e.account_id AND a.family_id = target)
     OR EXISTS (SELECT 1 FROM public.removed_member_windows AS w WHERE w.account_id = e.account_id AND w.family_id = target)
     OR EXISTS (SELECT 1 FROM public.health_profiles AS hp WHERE hp.id = e.profile_id AND hp.family_id = target);
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.purge_family_data_exports(uuid) FROM PUBLIC;--> statement-breakpoint
DO $$
BEGIN
  EXECUTE format('GRANT EXECUTE ON FUNCTION public.purge_family_data_exports(uuid) TO %I',
    current_user || '_family_deletion');
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.finalize_family_deletion(request_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE target uuid; owner_id uuid;
BEGIN
  SELECT r.family_id INTO target FROM public.family_deletion_requests AS r WHERE r.id = request_id;
  PERFORM 1 FROM public.accounts AS a WHERE a.family_id = target ORDER BY a.id FOR UPDATE;
  SELECT f.owner_account_id INTO owner_id FROM public.families AS f WHERE f.id = target FOR UPDATE;
  PERFORM 1 FROM public.family_deletion_requests AS r
    WHERE r.id = request_id AND r.status = 'pending' AND r.execute_at <= now() FOR UPDATE;
  IF target IS NULL OR NOT FOUND THEN
    RAISE EXCEPTION 'Yêu cầu xoá nhà không còn chờ hoặc chưa đến hạn' USING ERRCODE = '55000';
  END IF;
  IF owner_id IS NULL OR EXISTS (SELECT 1 FROM public.accounts AS a
    WHERE a.family_id = target AND a.id <> owner_id) THEN
    RAISE EXCEPTION 'Nhà còn thành viên ngoài Chủ hộ' USING ERRCODE = '23514';
  END IF;
  DELETE FROM public.data_exports AS e
  WHERE e.account_id = owner_id
     OR EXISTS (SELECT 1 FROM public.removed_member_windows AS w WHERE w.account_id = e.account_id AND w.family_id = target)
     OR (e.profile_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.health_profiles AS hp WHERE hp.id = e.profile_id));
  UPDATE public.accounts SET family_id = NULL, family_role = NULL, health_profile_id = NULL
    WHERE id = owner_id;
  DELETE FROM public.families WHERE id = target;
END $$;
