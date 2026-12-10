#!/usr/bin/env bash
set -euo pipefail

# Kịch bản precheck / offline cutover / rollback đồng thời DB + S3 cho AN GEN v1.2 trên Production.
# Không nhúng bí mật; nạp env từ `.env` qua `.` (thay vì `docker --env-file` để tránh dính dấu nháy đơn).

PROJECT_DIR="${PROJECT_DIR:-}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/angia-prod}"
DB_NETWORK="${DB_NETWORK:-db-prod}"
STORAGE_NETWORK="${STORAGE_NETWORK:-storage}"
POSTGRES_IMAGE="${POSTGRES_IMAGE:-postgres:16-alpine}"
COMPOSE_FILE="${COMPOSE_FILE:-compose.yml}"

usage() {
  cat <<'EOF'
Cách dùng:
  TARGET_API_IMAGE=ghcr.io/trinhquocthinh/angia-api@sha256:... AGE_RECIPIENT=age1... \
    bash scripts/ops/prod-v12-cutover.sh <precheck|cutover|rollback> [tùy chọn]

Lệnh con:
  precheck
    Kiểm tra quyền tệp KEK (0400, 10001:10001) và chạy SQL preflight chỉ đếm metadata (0 PII).
  cutover [--confirm-purge-enforce]
    Kiểm queue email = 0, dừng api/worker, sao lưu mã hóa age cả DB (pg_dump -Fc) lẫn S3 (ANGIAS3B),
    chạy migrate -> provision -> encrypt x2 -> verify (khô), và chỉ chạy --purge-orphans --enforce-checks
    nếu có cờ --confirm-purge-enforce.
  rollback <db_dump.age> <s3_archive.age> <age_identity_file>
    Khôi phục ĐỒNG THỜI PostgreSQL và toàn bộ bucket S3 từ cặp backup cùng recovery point.
EOF
}

require_cmd() {
  for cmd in docker age sha256sum stat; do
    command -v "$cmd" >/dev/null 2>&1 || { echo "Thiếu lệnh bắt buộc: $cmd" >&2; exit 1; }
  done
}

load_project_env() {
  [[ -n "$PROJECT_DIR" ]] || { echo "Cần đặt PROJECT_DIR trỏ tới thư mục compose Production" >&2; exit 1; }
  [[ -f "$PROJECT_DIR/.env" ]] || { echo "Không thấy tệp env tại $PROJECT_DIR/.env" >&2; exit 1; }
  set -a
  # shellcheck disable=SC1091
  . "$PROJECT_DIR/.env"
  set +a
  : "${DATABASE_OWNER_URL:?Thiếu DATABASE_OWNER_URL trong .env}"
  : "${S3_ENDPOINT:?Thiếu S3_ENDPOINT trong .env}"
  : "${S3_REGION:?Thiếu S3_REGION trong .env}"
  : "${S3_BUCKET:?Thiếu S3_BUCKET trong .env}"
  : "${S3_ACCESS_KEY_ID:?Thiếu S3_ACCESS_KEY_ID trong .env}"
  : "${S3_SECRET_ACCESS_KEY:?Thiếu S3_SECRET_ACCESS_KEY trong .env}"
  : "${S3_FORCE_PATH_STYLE:?Thiếu S3_FORCE_PATH_STYLE trong .env}"
}

check_kek_file() {
  local kek_path="$PROJECT_DIR/health_master_keys"
  [[ -f "$kek_path" ]] || { echo "Thiếu tệp KEK: $kek_path" >&2; exit 1; }
  local perms
  perms=$(stat -c '%u:%g:%a' "$kek_path" 2>/dev/null || stat -f '%u:%g:%Lp' "$kek_path")
  [[ "$perms" == "10001:10001:400" ]] || {
    echo "Sai quyền/chủ sở hữu $kek_path ($perms), bắt buộc 10001:10001:400" >&2
    exit 1
  }
  echo "[OK] KEK file $kek_path đạt chuẩn 10001:10001 mode 400"
}

run_ops_container() {
  : "${TARGET_API_IMAGE:?Cần đặt TARGET_API_IMAGE=ghcr.io/trinhquocthinh/angia-api@sha256:...}"
  local cid
  cid=$(docker create --user 10001:10001 --read-only --tmpfs /tmp \
    --cap-drop ALL --security-opt no-new-privileges:true --ulimit core=0 \
    --network "$DB_NETWORK" \
    -v "$PROJECT_DIR/health_master_keys:/run/secrets/health_master_keys:ro" \
    -e TZ=Asia/Ho_Chi_Minh \
    -e HEALTH_DATA_MASTER_KEYS_FILE=/run/secrets/health_master_keys \
    -e DATABASE_OWNER_URL -e S3_ENDPOINT -e S3_REGION -e S3_BUCKET \
    -e S3_ACCESS_KEY_ID -e S3_SECRET_ACCESS_KEY -e S3_FORCE_PATH_STYLE \
    "$TARGET_API_IMAGE" "$@")
  docker network connect "$STORAGE_NETWORK" "$cid"
  local rc=0
  docker start -a "$cid" || rc=$?
  docker rm -f "$cid" >/dev/null 2>&1 || true
  return "$rc"
}

run_ops_stdout() {
  : "${TARGET_API_IMAGE:?Cần đặt TARGET_API_IMAGE=ghcr.io/trinhquocthinh/angia-api@sha256:...}"
  docker run --rm --user 10001:10001 --read-only --tmpfs /tmp \
    --cap-drop ALL --security-opt no-new-privileges:true --ulimit core=0 \
    --network "$STORAGE_NETWORK" \
    -e TZ=Asia/Ho_Chi_Minh \
    -e S3_ENDPOINT -e S3_REGION -e S3_BUCKET \
    -e S3_ACCESS_KEY_ID -e S3_SECRET_ACCESS_KEY -e S3_FORCE_PATH_STYLE \
    "$TARGET_API_IMAGE" "$@"
}

run_ops_stdin() {
  : "${TARGET_API_IMAGE:?Cần đặt TARGET_API_IMAGE=ghcr.io/trinhquocthinh/angia-api@sha256:...}"
  docker run --rm -i --user 10001:10001 --read-only --tmpfs /tmp \
    --cap-drop ALL --security-opt no-new-privileges:true --ulimit core=0 \
    --network "$STORAGE_NETWORK" \
    -e TZ=Asia/Ho_Chi_Minh \
    -e S3_ENDPOINT -e S3_REGION -e S3_BUCKET \
    -e S3_ACCESS_KEY_ID -e S3_SECRET_ACCESS_KEY -e S3_FORCE_PATH_STYLE \
    "$TARGET_API_IMAGE" "$@"
}

run_precheck_sql() {
  : "${TARGET_API_IMAGE:?Cần đặt TARGET_API_IMAGE=ghcr.io/trinhquocthinh/angia-api@sha256:...}"
  docker run --rm --user 10001:10001 --read-only --tmpfs /tmp \
    --cap-drop ALL --security-opt no-new-privileges:true \
    --network "$DB_NETWORK" -e DATABASE_OWNER_URL "$TARGET_API_IMAGE" \
    node --input-type=module -e '
      import pg from "pg";
      const c = new pg.Client({ connectionString: process.env.DATABASE_OWNER_URL });
      await c.connect();
      try {
        const [{ current_database, user }] = (await c.query("SELECT current_database(), current_user AS user")).rows;
        const [{ families }] = (await c.query("SELECT count(*)::int AS families FROM public.families")).rows;
        const [{ images }] = (await c.query("SELECT count(*)::int AS images FROM public.source_documents WHERE image_key IS NOT NULL")).rows;
        const [{ adult_guardians }] = (await c.query(`SELECT count(*)::int AS adult_guardians FROM public.profile_guardians g JOIN public.health_profiles p ON p.id=g.health_profile_id WHERE p.birth_year::text ~ '\''^[0-9]{4}$'\'' AND extract(year FROM now() AT TIME ZONE '\''Asia/Ho_Chi_Minh'\'')::int - p.birth_year::int >= 18`)).rows;
        const [{ pgboss_exists }] = (await c.query("SELECT to_regclass('\''pgboss.job'\'') IS NOT NULL AS pgboss_exists")).rows;
        const pending_email_jobs = pgboss_exists ? (await c.query("SELECT count(*)::int AS n FROM pgboss.job WHERE name='\''send-transactional-email'\'' AND state IN ('\''created'\'','\''retry'\'','\''active'\'')")).rows[0].n : 0;
        const [{ adherence_collisions }] = (await c.query(`WITH n AS (SELECT id, health_profile_id, from_date, to_date, regexp_replace(lower(normalize(medication_name_normalized, NFKC)), '\''[\\u00AD\\u200B-\\u200F\\u2060\\uFEFF]'\'', '\'''\'', '\''g'\'') AS k, medication_name_normalized AS old FROM public.adherence_periods) SELECT count(*)::int AS adherence_collisions FROM n a JOIN n b ON a.health_profile_id=b.health_profile_id AND a.id<b.id AND a.old<>b.old AND a.k=b.k AND daterange(a.from_date,a.to_date,'\''[]'\'') && daterange(b.from_date,b.to_date,'\''[]'\'')`)).rows;
        const out = { current_database, user, families, images, adult_guardians, pending_email_jobs, adherence_collisions };
        console.log(JSON.stringify(out, null, 2));
        if (pending_email_jobs > 0 || adherence_collisions > 0) process.exitCode = 1;
      } finally { await c.end(); }
    '
}

cmd_precheck() {
  require_cmd
  load_project_env
  check_kek_file
  echo "=== Precheck DB & hàng đợi email (0 PII) ==="
  run_precheck_sql
}

cmd_cutover() {
  local enforce=false
  if [[ "${1:-}" == "--confirm-purge-enforce" ]]; then
    enforce=true
  elif [[ $# -gt 0 ]]; then
    echo "Tham số không hợp lệ: $1" >&2; exit 1
  fi
  : "${AGE_RECIPIENT:?Cần đặt AGE_RECIPIENT=age1... để mã hóa backup DB + S3}"
  require_cmd
  load_project_env
  check_kek_file
  mkdir -p "$BACKUP_DIR"

  echo "=== [0/5] Precheck hàng đợi email & va chạm adherence ==="
  run_precheck_sql

  local ts db_backup s3_backup manifest
  ts=$(date -u +%Y%m%dT%H%M%SZ)
  db_backup="$BACKUP_DIR/pre-v1.2-db-$ts.dump.age"
  s3_backup="$BACKUP_DIR/pre-v1.2-s3-$ts.s3bak.age"
  manifest="$BACKUP_DIR/pre-v1.2-manifest-$ts.sha256"

  echo "=== [1/5] Dừng api và worker (giữ DB + Garage) ==="
  docker compose -f "$PROJECT_DIR/$COMPOSE_FILE" --project-directory "$PROJECT_DIR" stop -t 60 api worker

  echo "=== [2/5] Backup mã hóa song song DB (pg_dump -Fc) và S3 bucket (ANGIAS3B) ==="
  docker run --rm --network "$DB_NETWORK" -e PGURL="$DATABASE_OWNER_URL" "$POSTGRES_IMAGE" \
    sh -ec 'pg_dump -Fc --no-owner "$PGURL"' | age -r "$AGE_RECIPIENT" -o "$db_backup"
  run_ops_stdout node apps/api/dist/ops/backupS3BucketCli.js --export | age -r "$AGE_RECIPIENT" -o "$s3_backup"
  sha256sum "$db_backup" "$s3_backup" > "$manifest"
  echo "[OK] Đã lưu backup 14 ngày: $db_backup và $s3_backup ($manifest)"

  echo "=== [3/5] Migrate (0057 -> 0059) & Provision Family DEKs ==="
  run_ops_container node apps/api/dist/shared/db/migrate.js
  run_ops_container node apps/api/dist/ops/provisionFamilyKeysCli.js

  echo "=== [4/5] Encrypt Health Data & S3 Objects (chạy 2 lần kiểm idempotent) ==="
  run_ops_container node apps/api/dist/ops/encryptHealthDataCli.js
  run_ops_container node apps/api/dist/ops/encryptHealthDataCli.js

  echo "=== [5/5] Verify Encryption (chạy khô soát orphanObjects / missing / email) ==="
  run_ops_container node apps/api/dist/ops/verifyEncryptionCli.js || true
  if [[ "$enforce" == "true" ]]; then
    echo "=== Khóa ràng buộc CHECK & dọn orphan S3 (--purge-orphans --enforce-checks) ==="
    run_ops_container node apps/api/dist/ops/verifyEncryptionCli.js --purge-orphans --enforce-checks
    echo "=== HOÀN TẤT CUTOVER — BÂY GIỜ MỚI ĐƯỢC MERGE PR PROMOTE ==="
  else
    echo "Đã dừng trước --purge-orphans --enforce-checks. Kiểm tra danh sách orphan rồi chạy lại với --confirm-purge-enforce (hoặc gọi verifyEncryptionCli --purge-orphans --enforce-checks)."
  fi
}

cmd_rollback() {
  [[ $# -eq 3 ]] || { echo "Cần đúng 3 tham số: <db_dump.age> <s3_archive.age> <age_identity_file>" >&2; exit 1; }
  local db_backup="$1" s3_backup="$2" age_key="$3"
  require_cmd
  load_project_env
  [[ -f "$db_backup" && -f "$s3_backup" && -f "$age_key" ]] || { echo "Thiếu tệp backup hoặc khóa age" >&2; exit 1; }

  echo "=== Dừng api/worker trước khi rollback DB + S3 ==="
  docker compose -f "$PROJECT_DIR/$COMPOSE_FILE" --project-directory "$PROJECT_DIR" stop -t 60 api worker

  echo "=== Khôi phục PostgreSQL (pg_restore --clean --if-exists) ==="
  age -d -i "$age_key" "$db_backup" | \
    docker run --rm -i --network "$DB_NETWORK" -e PGURL="$DATABASE_OWNER_URL" "$POSTGRES_IMAGE" \
      sh -ec 'pg_restore --clean --if-exists --no-owner -d "$PGURL"'

  echo "=== Khôi phục Garage S3 bucket (backupS3BucketCli --restore) ==="
  age -d -i "$age_key" "$s3_backup" | run_ops_stdin node apps/api/dist/ops/backupS3BucketCli.js --restore
  echo "[OK] Đã khôi phục đồng bộ DB + S3 từ $db_backup và $s3_backup."
}

case "${1:-}" in
  precheck) shift; cmd_precheck "$@" ;;
  cutover) shift; cmd_cutover "$@" ;;
  rollback) shift; cmd_rollback "$@" ;;
  *) usage; exit 1 ;;
esac
