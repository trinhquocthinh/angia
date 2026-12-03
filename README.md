<div align="center">

<img src="apps/web/public/logo.webp" alt="Logo AN GIA" width="88" height="88" />

# AN GIA

**Sổ tay chăm sóc sức khỏe gia đình tự lưu trữ (Self-hosted Family Health Notebook)**

_Chăm chút từng thói quen, chở che từng thế hệ._

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.13-339933?style=flat-square&logo=node.js&logoColor=white)](.nvmrc)
[![Yarn](https://img.shields.io/badge/Yarn-4.18-2C8EBB?style=flat-square&logo=yarn&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.base.json)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](apps/web/package.json)
[![Hono](https://img.shields.io/badge/Hono-4-E36002?style=flat-square&logo=hono&logoColor=white)](apps/api/package.json)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20RLS-4169E1?style=flat-square&logo=postgresql&logoColor=white)](docker-compose.dev.yml)

[Tổng quan](#tổng-quan) · [Kiến trúc](#kiến-trúc-hệ-thống) · [Bảo mật & Y đức](#bảo-mật-cô-lập-dữ-liệu--nguyên-tắc-y-đức) · [Khởi động nhanh](#khởi-động-nhanh) · [Kiểm thử & CI](#kiểm-thử--cổng-chất-lượng) · [Vận hành](#công-cụ-vận-hành)

</div>

---

## Tổng quan

> **Phát hành hiện hành: `v1.2` (2026-12-03) — Mã hóa dữ liệu gia đình & Gia cố Web/API (`ADR-CRYPTO-001` v1.1.0, Epic `E34` `14/14` task DoD).** Tag annotated [`v1.2`](https://github.com/trinhquocthinh/angia/tree/v1.2) trỏ vào commit squash `chore(release): v1.2` trên nhánh `release/v1.2` (cha `prod` `b45764c4` của `v1.0`). Mã ứng dụng khớp 100% source `sit` `58d367d6` đang chạy trên Production (`api` `sha256:b2e73a05...`, `worker` `sha256:c1383e76...`, `web` `sha256:05da7f30...`); chỉ `README.md` bổ sung hồ sơ đóng phát hành. Lịch sử phát triển chi tiết (`PR #98` → `PR #109`: Google OIDC, chống spam đăng ký PoW, GA4, tối ưu CI 4 shard và mã hóa phong bì gia đình `ANGIAE01`) giữ nguyên trên nhánh `sit`.

**AN GIA** là nền tảng web tự lưu trữ giúp các gia đình quản lý tập trung hồ sơ sức khỏe cho nhiều thế hệ — từ ông bà, cha mẹ đến trẻ nhỏ. Hệ thống hỗ trợ số hóa đơn thuốc và phiếu xét nghiệm bằng AI (có con người đối chiếu trước khi lưu), tạo lịch nhắc uống thuốc theo buổi (**Sáng / Trưa / Chiều / Tối** và **Khi cần**), theo dõi chỉ số sinh tồn, ghi nhận nhật ký đau nhức trên mô hình cơ thể 3D và xuất bản tóm tắt chuẩn bị tái khám.

### Phân hệ nghiệp vụ chính

| Phân hệ                              | Năng lực cốt lõi                                                                                                                                                                                                                                                           |
| :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gia đình & Phân quyền**            | Mô hình hộ gia đình đa thành viên với 3 lớp quyền: **Quản trị chính / Đồng quản lý** (`main`), **Thành viên liên kết** (`member` — chỉ tự xem hồ sơ cá nhân qua cơ chế đồng thuận), và **Người giám hộ** cho hồ sơ trẻ dưới 18 tuổi.                                       |
| **Số hóa chứng từ bằng AI**          | Tải ảnh đơn thuốc, phiếu xét nghiệm, ảnh màn hình máy đo (hỗ trợ cả HEIC). Ảnh được làm sạch metadata, tùy chọn che vùng định danh (`ocr-mask`), trích xuất bản nháp bất đồng bộ qua `pg-boss` và **bắt buộc người dùng xác nhận** trước khi ghi vào sổ.                   |
| **Thuốc & Lịch nhắc**                | Quản lý đợt thuốc ngắn hạn/dài hạn, thuốc bôi/dùng ngoài, thuốc dùng khi cần (PRN), xác nhận liều **Đã dùng** theo thời gian thực giữa các thành viên, gửi thông báo **Web Push** theo khung giờ đã cài đặt và nhắc lịch tái khám.                                         |
| **Chỉ số, Xét nghiệm & Sổ đau nhức** | Theo dõi huyết áp, đường huyết, cân nặng, nhịp tim, thân nhiệt và kết quả xét nghiệm kèm biểu đồ xu hướng (ECharts). Nhật ký đau nhức tích hợp **bản đồ cơ thể 3D** (Three.js / React Three Fiber) với danh mục 21 vùng / 35 vị trí giải phẫu và ghi chú bài tập phục hồi. |
| **Tóm tắt đi khám & Dữ liệu**        | Dòng thời gian hợp nhất theo hồ sơ, bản tóm tắt tối ưu in A4 mang theo khi tái khám, xuất toàn bộ dữ liệu gia đình dạng nén (`ZIP`) và quy trình xóa tài khoản / xóa nhà an toàn.                                                                                          |
| **Trải nghiệm đa thế hệ**            | Hỗ trợ chế độ **Chữ lớn / Người lớn tuổi** (`angia-large-text`), giao diện **Sáng / Tối / Theo hệ thống**, điều hướng thích ứng (Bottom Dock trên mobile, Rail trên tablet, Header Pill trên desktop), kiểm chuẩn **WCAG 2.2 AA** với `@axe-core/playwright`.              |

---

## Kiến trúc hệ thống

AN GIA được thiết kế theo mô hình **Modular Monolith** trên Yarn Workspaces, tách rõ luồng đồng bộ (API), luồng bất đồng bộ (Worker) và giao diện client (SPA + trang giới thiệu tĩnh `/gioi-thieu` tối ưu SEO/GEO).

```mermaid
flowchart LR
  subgraph Client["Trình duyệt / PWA"]
    WEB["@angia/web<br/>React 19 · TanStack Router & Query"]
    INTRO["/gioi-thieu<br/>Trang giới thiệu tĩnh SEO/GEO"]
    SW["Service Worker<br/>Web Push"]
  end

  subgraph Core["Tầng dịch vụ Node.js 22"]
    API["@angia/api<br/>Hono · Zod OpenAPI · Drizzle"]
    WORKER["@angia/worker<br/>pg-boss Queues & Cron Jobs"]
  end

  subgraph Data["Hạ tầng lưu trữ"]
    PG[("PostgreSQL 16<br/>Row-Level Security + pg-boss")]
    S3[("Garage S3<br/>Ảnh chứng từ & bản xuất ZIP")]
  end

  subgraph External["Dịch vụ tích hợp (tùy chọn)"]
    IDP["Authentik / Google OIDC"]
    AI["OpenRouter / Woku AI<br/>+ ocr-mask"]
    SMTP["SMTP / Brevo / Mailpit"]
    PUSH["Web Push Services"]
  end

  WEB -->|"REST JSON + CSRF Cookie"| API
  INTRO -->|"Điều hướng đăng ký/đăng nhập"| WEB
  API -->|"withFamilyScope / withSelfScope"| PG
  API -->|"Put/Get/Delete Object"| S3
  API -->|"Enqueue Jobs"| PG
  API -->|"OIDC Flow"| IDP
  API -->|"Redaction Hint"| AI
  WORKER -->|"Consume Jobs & Cron"| PG
  WORKER -->|"Đọc/Xóa/Đóng gói Object"| S3
  WORKER -->|"Zero-PII OCR"| AI
  WORKER -->|"Email giao dịch"| SMTP
  WORKER -->|"Gửi nhắc lịch"| PUSH
  PUSH --> SW
```

### Phân tầng & Quy ước mã nguồn (Clean Architecture)

Mỗi phân hệ trong `apps/api/src/features/*`, `apps/worker/src/features/*` và `apps/web/src/features/*` tuân thủ hướng phụ thuộc một chiều, được cưỡng chế tự động bởi ESLint (`tooling/eslint/layerBoundaries.test.ts`):

```text
Presentation  ──▶  Application (Use Cases & Ports)  ──▶  Domain (Thuần nghiệp vụ)
                                ▲
                                │ hiện thực Ports
                         Infrastructure (Drizzle, S3, HTTP, AI)
```

- **Tầng `domain/`**: Hoàn toàn thuần túy, **không import thư viện ngoài** (không phụ thuộc framework, ORM hay HTTP client).
- **Kỷ luật kích thước tệp**: Tối đa **250 dòng/tệp**, **60 dòng/hàm**; mỗi tệp chứa đúng 1 component / 1 use case / 1 tiện ích; tệp `index.ts` chỉ thực hiện re-export.
- **Contract-first**: Mọi schema yêu cầu/phản hồi được định nghĩa bằng **Zod v4** tại `packages/contracts`, sinh tự động tài liệu `packages/contracts/openapi.json` và mã kiểu client TypeScript (`openapi-fetch` + `openapi-typescript`) cho frontend.

---

## Bảo mật, Cô lập dữ liệu & Nguyên tắc y đức

### 1. Cô lập đa gia đình bằng PostgreSQL RLS

- Mọi truy vấn dữ liệu sức khỏe đều bắt buộc chạy trong transaction `withFamilyScope` hoặc `withSelfScope`, thiết lập ngữ cảnh phiên PostgreSQL trước khi truy vấn.
- **Tách biệt quyền DB**: Tiến trình runtime (`api`, `worker`) chỉ kết nối bằng role ứng dụng `angia_<env>_app` mang thuộc tính **`NOBYPASSRLS`**. Role owner chỉ sử dụng cho migration (`DATABASE_OWNER_URL`).
- **Tự động khóa quyền ghi tự xem**: Các bảng dữ liệu gia đình áp dụng policy `RESTRICTIVE` đối với phiên `member`; các bảng sổ đau nhức chỉ cho phép thao tác đúng `profile_id` đã liên kết.
- Mọi API route dữ liệu sức khỏe đều phải có integration test `expectCrossFamilyDenied` kiểm chứng trả về đồng nhất không rò rỉ sự tồn tại dữ liệu giữa các gia đình.

### 2. Xác thực, Phiên làm việc & Phòng vệ

- **Đa phương thức đăng nhập**: Mật khẩu cục bộ (băm **Argon2**), **Authentik OIDC** và **Google OIDC**.
- **Chống CSRF & Lạm dụng**: Cookie phiên ký độc lập (`SESSION_COOKIE_SECRET`), bắt buộc kiểm tra CSRF cho mọi mutation, bảo vệ đăng ký bằng **Altcha Proof-of-Work**, và giới hạn tần suất (rate limit) đa tầng theo cặp IP/tài khoản, IP gốc (đọc `X-Forwarded-For` tin cậy qua `TRUSTED_PROXY_CIDRS`) và theo hộ gia đình (`429 ERR_RATE_LIMITED` + `Retry-After`).
- **Đồng bộ thu hồi phiên**: Worker đối chiếu định kỳ với Authentik để thu hồi ngay phiên của tài khoản bị khóa hoặc bị gỡ quyền truy cập.

### 3. Quyền riêng tư AI & Kiểm soát chi phí

- **Zero-PII & Human-in-the-loop**: Không gửi định danh cá nhân sang nhà cung cấp AI; hỗ trợ che vùng nhạy cảm trên ảnh trước khi trích xuất; kết quả AI chỉ là bản nháp cần người dùng đối chiếu và xác nhận.
- **Giới hạn tài nguyên & Ngân sách**: Chặn thân JSON vượt **1 MiB** (đếm byte thực trước validation), giới hạn stream OCR tại worker ở **10 MiB**, timeout kết nối S3 **2s** / deadline **30s**, hạn mức dung lượng & số lượt tải ảnh theo gia đình và trần chi phí AI theo tháng (`AI_DEFAULT_MONTHLY_CAP_USD`).

### 4. Nguyên tắc trung lập lâm sàng (BR-033)

- AN GIA là **công cụ ghi chép và tổ chức thông tin sức khỏe**, tuyệt đối **không** đưa ra chẩn đoán y khoa, lời khuyên điều trị hay nhãn đánh giá mang tính lâm sàng (như _"tốt / xấu / bất thường / nguy hiểm"_). Quy tắc này được kiểm tra tự động trong bộ test cho cả giao diện ứng dụng lẫn nội dung công khai `/gioi-thieu` và `llms.txt`.

---

## Ngăn xếp công nghệ

| Tầng                           | Công nghệ chính                                                                                                                                                                                                      |
| :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend (`@angia/web`)**    | React 19 · TypeScript 5.9 · Vite 8 · TanStack Router (file-based, auto code-splitting) · TanStack Query · React Hook Form · Tailwind CSS v4 · ECharts 6 · Three.js & React Three Fiber · `heic-to` · `openapi-fetch` |
| **Backend API (`@angia/api`)** | Node.js 22 LTS · Hono 4 · `@hono/zod-openapi` · Drizzle ORM · `pg` · `pg-boss` 12 · Argon2 · `openid-client` · `altcha-lib` · AWS SDK v3 (S3) · Pino · OpenTelemetry API                                             |
| **Worker (`@angia/worker`)**   | Node.js 22 LTS · `pg-boss` 12 · Sharp (xử lý & làm sạch ảnh) · `fflate` (đóng gói ZIP) · Nodemailer (SMTP) · `@angia/web-push`                                                                                       |
| **Shared Packages**            | `@angia/contracts` (Zod v4 schemas, DTOs, OpenAPI spec) · `@angia/web-push` (wrapper VAPID Web Push)                                                                                                                 |
| **Hạ tầng dữ liệu**            | PostgreSQL 16 (RLS) · Garage S3 v2.4 (Object Storage) · Mailpit (SMTP dev/SIT) · Docker & Docker Compose v2                                                                                                          |
| **Chất lượng & Kiểm thử**      | Vitest 5 · Testcontainers (PostgreSQL) · Playwright + `@axe-core/playwright` · Lighthouse CI · ESLint 9 · Prettier · `jscpd` · Knip · Commitlint & Husky                                                             |

---

## Cấu trúc Monorepo

```text
angia/
├── apps/
│   ├── api/                 # Hono REST API, Drizzle schema & 57 SQL migrations, OpenAPI generator
│   │   ├── drizzle/         # Các tệp migration SQL và snapshot lược đồ
│   │   ├── src/features/    # 31 phân hệ nghiệp vụ (Domain / Application / Infrastructure / Presentation)
│   │   └── test/isolation/  # Kiểm thử cô lập RLS & ma trận phân quyền đa gia đình
│   ├── web/                 # Ứng dụng React 19 SPA + trang công khai /gioi-thieu
│   │   ├── e2e/             # Bộ Playwright E2E theo từng tính năng & WCAG AA
│   │   ├── public/          # Tài sản cục bộ (font, icon 3D, OG image, robots.txt, sitemap.xml, llms.txt)
│   │   └── src/features/    # 27 phân hệ giao diện client
│   └── worker/              # Tiến trình nền pg-boss (OCR, Web Push, Email, xuất dữ liệu, dọn dẹp S3/DB)
├── packages/
│   ├── contracts/           # Hợp đồng Zod v4 dùng chung web ↔ api và openapi.json
│   └── web-push/            # Đóng gói giao thức gửi thông báo đẩy Web Push (VAPID)
├── scripts/
│   ├── dev/                 # Khởi tạo Garage S3 cục bộ & script seed dữ liệu thử nghiệm
│   ├── ops/                 # Công cụ vận hành: đối soát RLS, OCR latency, lời nhắc, legal PDF, migration danh tính
│   ├── perf/                # Kiểm tra ngân sách bundle đầu trang (≤ 200 KiB gzip)
│   └── model/               # Tối ưu & kiểm tra kích thước mô hình 3D (.glb)
├── tooling/                 # Unit test cho ESLint boundaries, CSP, SEO/GEO trang /gioi-thieu, tài liệu pháp lý
├── docker/dev/              # Cấu hình init PostgreSQL roles (owner/app) và Garage S3 cho môi trường dev
├── legal/                   # Văn bản điều khoản sử dụng & chính sách bảo mật phiên bản hóa
└── e2e/                     # Kịch bản kiểm thử khói (smoke) & hồi quy end-to-end cho môi trường SIT
```

---

## Khởi động nhanh

### Yêu cầu môi trường

- **Node.js**: `>= 22.13.0` (xem [`.nvmrc`](.nvmrc))
- **Trình quản lý gói**: **Yarn 4.18.1** thông qua `corepack`
- **Container**: Docker Engine + Docker Compose v2

> **Lưu ý cho macOS sử dụng Colima**: Khi chạy integration test với Testcontainers, cần khai báo socket Docker:
>
> ```bash
> export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"
> export TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE="/var/run/docker.sock"
> ```

### Các bước thiết lập cục bộ

```bash
# 1. Kích hoạt Yarn 4 và cài đặt dependencies
corepack enable
yarn install

# 2. Khởi tạo cấu hình môi trường cục bộ
cp .env.example .env

# 3. Khởi động hạ tầng dev (PostgreSQL 16 + Garage S3 + Mailpit) và tạo bucket/key tự động
yarn dev:infra

# 4. Chạy database migrations bằng role owner
yarn db:migrate

# 5. Khởi chạy đồng thời contracts (watch), API, worker và web
yarn dev
```

### Địa chỉ dịch vụ cục bộ

| Dịch vụ                        | Địa chỉ                            | Ghi chú                                                       |
| :----------------------------- | :--------------------------------- | :------------------------------------------------------------ |
| **Web App (SPA)**              | `http://localhost:5173`            | Vite dev server, tự proxy `/api` sang `:3000`                 |
| **Trang giới thiệu công khai** | `http://localhost:5173/gioi-thieu` | Chuẩn hóa 301 từ `/gioi-thieu/` và `/gioi-thieu.html`         |
| **API Server**                 | `http://localhost:3000`            | Kiểm tra sức khỏe: `curl -s http://localhost:3000/api/health` |
| **PostgreSQL 16**              | `127.0.0.1:5432`                   | DB `angia_dev` (owner `angia_dev` / runtime `angia_dev_app`)  |
| **Garage S3**                  | `http://127.0.0.1:3900`            | Bucket `angia-dev`, tự khởi tạo qua `yarn dev:storage-init`   |
| **Mailpit Web UI**             | `http://localhost:8025`            | Hộp thư cục bộ xem email giao dịch (SMTP `:1025`)             |

Kiểm tra nhanh trạng thái sẵn sàng của hệ thống:

```bash
curl -s http://localhost:3000/api/health
# Kết quả kỳ vọng: {"status":"ok","db":"ok","storage":"ok"}
```

### Nạp dữ liệu mẫu phục vụ phát triển (tùy chọn)

```bash
yarn dev:seed:health                      # Dữ liệu sức khỏe mẫu cho môi trường dev
yarn dev:seed:reminders <main> <member>   # Dữ liệu nhắc thuốc & tái khám (xem scripts/dev/README.md)
```

---

## Cấu hình môi trường

Toàn bộ danh mục biến môi trường được mô tả chi tiết và đồng bộ schema Zod tại [`.env.example`](.env.example).

<details>
<summary><strong>Xem tóm tắt các nhóm biến môi trường chính</strong></summary>

| Nhóm                   | Biến tiêu biểu                                                                                                                               | Vai trò                                                                                      |
| :--------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **Cốt lõi & DB**       | `STACK`, `TZ`, `APP_BASE_URL`, `PORT`, `DATABASE_URL`, `DATABASE_OWNER_URL`                                                                  | Tách biệt kết nối runtime `NOBYPASSRLS` và role chạy migration.                              |
| **Object Storage**     | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`                                                          | Lưu trữ ảnh chứng từ y tế và tệp xuất dữ liệu trên Garage S3.                                |
| **Xác thực & Bí mật**  | `SESSION_COOKIE_SECRET`, `INVITATION_ENCRYPTION_KEY`, `USERNAME_HASH_SECRET`, `REGISTRATION_POW_SECRET`, `OIDC_*`, `GOOGLE_*`                | Phiên đăng nhập, mã hóa lời mời, PoW chống spam đăng ký, Authentik & Google OIDC.            |
| **AI OCR & Ngân sách** | `AI_RUN_MODE` (`fake`/`live`), `OPENROUTER_API_KEY`, `OCR_MASK_URL`, `AI_DEFAULT_MONTHLY_CAP_USD`, `SCAN_QUOTA_*`, `AI_BILLING_SOURCES_JSON` | Chạy giả lập không cần mạng ở dev hoặc gọi live provider kèm kiểm soát quota/chi phí.        |
| **Bảo vệ & Proxy**     | `QUOTA_FAMILY_*`, `RATE_LIMIT_HEAVY_PER_MINUTE`, `TRUSTED_PROXY_CIDRS`                                                                       | Giới hạn lưu trữ, số lượt tải/ngày, pending jobs và danh sách CIDR reverse proxy tin cậy.    |
| **Thông báo & Email**  | `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT`, `SMTP_*`, `MAIL_FROM`                                                     | Web Push (VAPID) và email giao dịch (Mailpit ở dev/SIT, Brevo STARTTLS ở Prod).              |
| **Tác vụ nền Worker**  | `ORPHAN_OBJECT_*`, `AUTHENTIK_API_TOKEN`, `IDP_ACCESS_GROUP_NAME`, `IDP_SYNC_*`, `REGISTRATION_KUMA_PUSH_URL`                                | Quét dọn S3 mồ côi lúc 03:00 (giờ VN), đồng bộ thu hồi phiên mỗi 5 phút và giám sát đăng ký. |

</details>

> **Quy tắc bắt buộc**: Mọi thay đổi biến môi trường phải cập nhật đồng thời [`.env.example`](.env.example) và schema kiểm định Zod tại `apps/*/src/shared/config/`.

---

## Kiểm thử & Cổng chất lượng

### Lệnh kiểm tra thường dùng

| Lệnh                               | Phạm vi kiểm tra                                                                                                                                                 |
| :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yarn generate:api`                | Biên dịch `@angia/contracts`, sinh `openapi.json` và cập nhật kiểu client `apps/web/src/shared/api/schema.gen.ts`                                                |
| `yarn check:api`                   | Đảm bảo hợp đồng OpenAPI và client sinh ra khớp 100% với mã đã commit                                                                                            |
| `yarn verify:fast`                 | Typecheck toàn workspace + chạy unit test liên quan đến thay đổi (chạy tự động ở git hook `pre-push`)                                                            |
| `yarn verify`                      | **Cổng chất lượng đầy đủ**: `generate:api` → `typecheck` → `lint` → `format:check` → `test` → `dup` (`jscpd`) → `knip` → `build` → `perf:budget` → `model:check` |
| `yarn test` / `yarn test:coverage` | Toàn bộ unit test cho `api`, `worker`, `web`, `contracts` và `tooling` kèm báo cáo độ phủ                                                                        |
| `yarn test:int`                    | Integration test chạy trên PostgreSQL 16 thật qua Testcontainers (kiểm chứng RLS, giao dịch đồng thời, HTTP matrix)                                              |
| `yarn test:perf`                   | Đo hiệu năng truy vấn cơ sở dữ liệu trên Testcontainers (chạy tách biệt, không chạy song song `test:int`)                                                        |
| `yarn perf:budget`                 | Đảm bảo mọi route trang đầu đạt ngân sách **≤ 200 KiB gzip** và không kéo `three`/`driver.js` vào gói khởi tạo                                                   |
| `yarn test:e2e:account`            | Playwright E2E cho luồng tài khoản, điều hướng, cỡ chữ và giao diện sáng/tối                                                                                     |
| `yarn test:e2e:body-map`           | Playwright E2E cho bản đồ cơ thể 3D và sổ đau nhức                                                                                                               |
| `yarn test:e2e:a11y`               | Kiểm định truy cập WCAG 2.2 AA bằng `@axe-core/playwright`                                                                                                       |
| `yarn test:lighthouse`             | Đánh giá hiệu năng & chất lượng web tự động bằng Lighthouse CI                                                                                                   |

### Quy trình CI/CD (GitHub Actions)

Workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) chạy song song 4 nhóm kiểm định trên mọi Pull Request và push vào nhánh `sit` / `prod`:

1. **Lint & Types**: `yarn npm audit` (runtime advisories) · `check:api` · `typecheck` · `test:e2e --list` · `lint` · `format:check` · `jscpd` · `knip`.
2. **Unit & Coverage**: Xây dựng contracts và chạy toàn bộ bộ unit test kèm độ phủ.
3. **Integration (Testcontainers)**: Chạy toàn bộ bộ kiểm thử tích hợp & cô lập đa gia đình RLS trên PostgreSQL container thực.
4. **Build & Docker**: Build sản phẩm, xác minh `perf:budget` (≤ 200 KiB gzip), `model:check` và kiểm thử dựng đủ 3 Docker image (`api`, `worker`, `web`).

Sau khi cổng gom `verify` đạt xanh trên nhánh `sit`, CI tự động phát tín hiệu dispatch mã commit SHA đã xác thực sang control-plane triển khai riêng (`homelab-deploy`) bằng GitHub App token ngắn hạn.

---

## Công cụ vận hành

Các script vận hành đặt tại `scripts/ops/` hỗ trợ kiểm tra, đối soát và bảo trì môi trường SIT/Production:

| Lệnh                                         | Mục đích                                                                            |
| :------------------------------------------- | :---------------------------------------------------------------------------------- |
| `yarn ops:rls-inventory`                     | Kiểm kê trạng thái bật RLS và policy trên toàn bộ bảng dữ liệu PostgreSQL           |
| `yarn ops:ocr-latency`                       | Đo độ trễ xử lý OCR (NFR-3) từ hàng đợi `pg-boss` (chỉ đọc)                         |
| `yarn ops:reminder-audit`                    | Đối soát độ chính xác lịch gửi lời nhắc 7 ngày qua phiên chỉ đọc theo từng gia đình |
| `yarn ops:legal-seed` / `yarn ops:legal-pdf` | Nạp phiên bản điều khoản pháp lý và xuất bản PDF đồng bộ                            |
| `yarn ops:identity-inventory`                | Kiểm kê và đối soát danh tính người dùng trước/sau chuyển đổi OIDC                  |

---

## Tài liệu liên quan

- **Hướng dẫn phát triển nội bộ**: [`AGENTS.md`](AGENTS.md) · [`CLAUDE.md`](CLAUDE.md)
- **Hướng dẫn kiểm thử E2E & Seed**: [`e2e/README.md`](e2e/README.md) · [`scripts/dev/README.md`](scripts/dev/README.md)
- **Kiểm thử cô lập đa gia đình (RLS)**: [`apps/api/test/isolation/README.md`](apps/api/test/isolation/README.md)
- **Hồ sơ đặc tả sản phẩm & kiến trúc**: Được quản lý tập trung tại kho tài liệu dự án (`project-docs/angia/` — bao gồm Business Rules, PRD, SDD, Tech Spec & Architecture, Test Cases Specification và Master Plan).

## Chống spam đăng ký

Đăng ký local cần PoW tự host dùng một lần, có hạn 2 phút, được giải trong Web Worker
cùng origin. API tiêu thụ proof nguyên tử trước Argon2. Google không cần PoW nhưng
cùng chịu quota account mới theo IP: 2/5 phút, 5/giờ và 10/24 giờ, tính theo cửa sổ
trượt và ghi cùng transaction tạo account. Các lần trùng username, lệch điều khoản
hoặc liên kết account Google hiện có không tiêu hao quota tạo mới.

API bắt buộc `REGISTRATION_POW_SECRET` riêng tối thiểu 32 ký tự. Áp migration
`0056_registration_security` trước API/worker mới và truyền biến vào container API.
Negative cache có giới hạn giúp request đã bị khóa không tiếp tục cập nhật bộ đếm
PostgreSQL. PoW không bảo đảm phân biệt người thật với script có khả năng giải challenge.

Worker dọn metadata định kỳ và có thể báo Kuma khi đạt 20 account mới/60 phút qua
`REGISTRATION_KUMA_PUSH_URL`. Cần tạo monitor riêng, cấu hình notification và kiểm
heartbeat trước khi coi cảnh báo đã hoạt động. Không thay đổi health check, VPS hay
Caddy dùng chung. Chặn F12/Inspect chỉ là cản thao tác giao diện trên Production.
