// Kiểm kê route theo NFR-4. Route mới phải được xếp vào một nhóm, nếu không TC-107 đỏ;
// route dữ liệu sức khỏe còn phải có ca kiểm thử trong crossFamilyIsolation.int.test.ts.
//  - scoped: nhắm tài nguyên của gia đình qua ID/token → expectCrossFamilyDenied.
//  - list:   trả danh sách theo gia đình của phiên → không lẫn dữ liệu gia đình khác.
//  - uniform: không chạm dữ liệu, mọi ID nhận cùng một phản hồi.
//  - self: GET /api/me/profile/*, đọc hồ sơ liên kết qua withSelfScope (SPEC-042, TC-570).
//  - self_write: POST/PATCH/DELETE /api/me/profile/pain-issues[/...], kiểm expectSelfWriteDenied.
export type HealthDataRouteKind = 'scoped' | 'list' | 'uniform' | 'self' | 'self_write';
export const HEALTH_DATA_ROUTES = {
  // SPEC-072: tài nguyên thuộc tài khoản; POST profileId cũng phải kiểm chéo gia đình.
  'POST /api/me/data-exports': 'scoped',
  'GET /api/me/data-exports/:id': 'scoped',
  'GET /api/me/data-exports/:id/file': 'scoped',
  'POST /api/health-profiles/:id/guardians': 'scoped',
  'GET /api/health-profiles/:id/guardians': 'scoped',
  'DELETE /api/health-profiles/:id/guardians/me': 'scoped',
  'GET /api/health-profiles/:id/pain-issues': 'scoped',
  'POST /api/health-profiles/:id/pain-issues': 'scoped',
  'GET /api/health-profiles/:id/pain-issues/:issueId': 'scoped',
  'GET /api/health-profiles/:id/pain-issues/:issueId/context': 'scoped',
  'PATCH /api/health-profiles/:id/pain-issues/:issueId': 'scoped',
  'POST /api/health-profiles/:id/pain-issues/:issueId/resolve': 'scoped',
  'POST /api/health-profiles/:id/pain-issues/:issueId/reopen': 'scoped',
  'GET /api/health-profiles/:id/pain-issues/:issueId/deletion-impact': 'scoped',
  'DELETE /api/health-profiles/:id/pain-issues/:issueId': 'scoped',
  'POST /api/health-profiles/:id/pain-issues/:issueId/entries': 'scoped',
  'PATCH /api/health-profiles/:id/pain-issues/:issueId/entries/:entryId': 'scoped',
  'DELETE /api/health-profiles/:id/pain-issues/:issueId/entries/:entryId': 'scoped',
  'POST /api/health-profiles/:id/pain-issues/:issueId/exercises': 'scoped',
  'PATCH /api/health-profiles/:id/pain-issues/:issueId/exercises/:exerciseId': 'scoped',
  'DELETE /api/health-profiles/:id/pain-issues/:issueId/exercises/:exerciseId': 'scoped',
  'GET /api/me/profile/pain-issues': 'self',
  'POST /api/me/profile/pain-issues': 'self_write',
  'GET /api/me/profile/pain-issues/:issueId': 'self',
  'GET /api/me/profile/pain-issues/:issueId/context': 'self',
  'PATCH /api/me/profile/pain-issues/:issueId': 'self_write',
  'POST /api/me/profile/pain-issues/:issueId/resolve': 'self_write',
  'POST /api/me/profile/pain-issues/:issueId/reopen': 'self_write',
  'GET /api/me/profile/pain-issues/:issueId/deletion-impact': 'self',
  'DELETE /api/me/profile/pain-issues/:issueId': 'self_write',
  'POST /api/me/profile/pain-issues/:issueId/entries': 'self_write',
  'PATCH /api/me/profile/pain-issues/:issueId/entries/:entryId': 'self_write',
  'DELETE /api/me/profile/pain-issues/:issueId/entries/:entryId': 'self_write',
  'POST /api/me/profile/pain-issues/:issueId/exercises': 'self_write',
  'PATCH /api/me/profile/pain-issues/:issueId/exercises/:exerciseId': 'self_write',
  'DELETE /api/me/profile/pain-issues/:issueId/exercises/:exerciseId': 'self_write',
  'GET /api/family/dose-week': 'list',
  'GET /api/health-profiles': 'list',
  'GET /api/health-profiles/linkable-accounts': 'list',
  'POST /api/health-profiles': 'scoped',
  'DELETE /api/health-profiles/:id': 'scoped',
  'PATCH /api/health-profiles/:id': 'scoped',
  'POST /api/health-profiles/:id/consent': 'uniform',
  'POST /api/health-profiles/:id/consent-attestation': 'scoped',
  'POST /api/health-profiles/:id/link-invitations': 'scoped',
  'DELETE /api/health-profiles/:id/link-invitations': 'scoped',
  // SPEC-040: tài khoản được mời (kể cả member) xem/xác nhận link bằng phiên + token.
  'GET /api/me/link-invitations/view': 'scoped',
  'POST /api/me/link-invitations/accept': 'scoped',
  'POST /api/health-profiles/:id/upload-batches': 'scoped',
  // SPEC-083: không đọc/ghi dữ liệu đã lưu nhưng nhận ảnh chưa che theo hồ sơ → kiểm khác gia đình.
  'POST /api/health-profiles/:id/redaction-suggestions': 'scoped',
  'GET /api/source-documents': 'list',
  'GET /api/source-documents/:id/review': 'scoped',
  'GET /api/source-documents/:id/image': 'scoped',
  'POST /api/source-documents/:id/approve': 'scoped',
  'GET /api/source-documents/:id/deletion-impact': 'scoped',
  'DELETE /api/source-documents/:id': 'scoped',
  'GET /api/health-profiles/:id/measurements': 'scoped',
  'GET /api/health-profiles/:id/measurements/series': 'scoped',
  'GET /api/health-profiles/:id/lab-result-series': 'scoped',
  'GET /api/health-profiles/:id/document-entries': 'scoped',
  'POST /api/health-profiles/:id/manual-records': 'scoped',
  'POST /api/health-profiles/:id/medication-courses': 'scoped',
  'GET /api/health-profiles/:id/medication-courses/stoppable': 'scoped',
  'GET /api/health-profiles/:id/medication-courses/current': 'scoped',
  'POST /api/health-profiles/:id/medication-courses/:courseId/stop': 'scoped',
  'POST /api/health-profiles/:id/prescriptions/:prescriptionId/reuse': 'scoped',
  'GET /api/health-profiles/:id/adherence-periods': 'scoped',
  'POST /api/health-profiles/:id/adherence-periods': 'scoped',
  'POST /api/health-profiles/:id/as-needed-doses': 'scoped',
  'GET /api/health-profiles/:id/as-needed-doses': 'scoped',
  'DELETE /api/health-profiles/:id/as-needed-doses/:doseId': 'scoped',
  'POST /api/health-profiles/:id/temperatures': 'scoped',
  'GET /api/health-profiles/:id/temperatures': 'scoped',
  'DELETE /api/health-profiles/:id/temperatures/:readingId': 'scoped',
  'PUT /api/health-profiles/:id/medication-courses/:courseId/interval': 'scoped',
  'GET /api/health-profiles/:id/dose-slots': 'scoped',
  'PUT /api/health-profiles/:id/dose-slots': 'scoped',
  'GET /api/health-profiles/:id/reminder-recipients': 'scoped',
  'PUT /api/health-profiles/:id/reminder-recipients': 'scoped',
  'GET /api/health-profiles/:id/visit-summary': 'scoped',
  'GET /api/health-profiles/:id/revisits': 'scoped',
  'GET /api/health-profiles/:id/prescriptions': 'scoped',
  'GET /api/health-profiles/:id/timeline': 'scoped',
  'GET /api/health-profiles/:id/prescriptions/:prescriptionId': 'scoped',
  'PUT /api/health-profiles/:id/prescriptions/:prescriptionId/revisit-date': 'scoped',
  // SPEC-035: người nhận hợp lệ (gồm member liên kết hồ sơ) đọc lời nhắc của mình.
  'GET /api/me/reminders/:reminderId': 'scoped',
  'GET /api/me/revisit-reminders/:reminderId': 'scoped',
  // SPEC-046: quyền tính từ người nhận/liên kết hiện hành, không requireMain; danh sách của ngày cho `main`.
  'POST /api/reminders/:reminderId/dose-confirmation': 'scoped',
  'DELETE /api/reminders/:reminderId/dose-confirmation': 'scoped',
  'GET /api/health-profiles/:id/reminders': 'scoped',
  // SPEC-042: mọi route tự xem lấy hồ sơ từ phiên, không nhận profileId từ request.
  'GET /api/me/profile': 'self',
  'GET /api/me/profile/medications/current': 'self',
  'GET /api/me/profile/prescriptions/:prescriptionId': 'self',
  'GET /api/me/profile/dose-slots': 'self',
  'PUT /api/me/profile/dose-slots': 'self_write',
  'GET /api/me/profile/reminders': 'self',
  'GET /api/me/profile/dose-week': 'self',
  'GET /api/me/profile/revisits': 'self',
  'GET /api/me/profile/timeline': 'self',
  'GET /api/me/profile/measurements/series': 'self',
  'GET /api/me/profile/lab-result-series': 'self',
  'GET /api/me/profile/temperatures': 'self',
  'GET /api/me/profile/as-needed-doses': 'self',
} as const satisfies Record<string, HealthDataRouteKind>;

type HealthDataRoute = keyof typeof HEALTH_DATA_ROUTES;

// TC-016: route dùng phiên phải chặn member 403. Loại trừ route xác nhận link liên kết, /api/me/reminders
// (SPEC-035: người nhận hợp lệ kể cả member đọc được lời nhắc của mình — TC-344/TC-345 kiểm riêng),
// route tự xem /api/me/profile (SPEC-042: member liên kết hồ sơ được đọc) và /api/reminders (SPEC-046, TC-486/488).
export const MEMBER_BLOCKED_SESSION_ROUTES = Object.keys(HEALTH_DATA_ROUTES).filter(
  (route) =>
    !route.includes('/me/link-invitations/') &&
    !route.includes(' /api/me/data-exports') &&
    !route.startsWith('GET /api/me/reminders/') &&
    !route.startsWith('GET /api/me/revisit-reminders/') &&
    !route.includes(' /api/me/profile') &&
    !route.includes(' /api/reminders/'),
);
// Record<RouteOfKind<'scoped'>, …> buộc test liệt kê đủ route của nhóm ngay lúc typecheck.
export type RouteOfKind<Kind extends string> = {
  [K in HealthDataRoute]: (typeof HEALTH_DATA_ROUTES)[K] extends Kind ? K : never;
}[HealthDataRoute];

// Không chứa dữ liệu sức khỏe: hạ tầng, xác thực, quản trị nhóm/tài khoản (BR-006) và trần ngân sách AI
// toàn hệ thống (SPEC-013, chỉ số tiền theo tháng).
export const NON_HEALTH_DATA_ROUTES: readonly string[] = [
  'GET /api/browser-policy',
  'GET /api/auth/register-challenge',
  // SPEC-074: cấu hình đăng ký toàn hệ thống, không chứa dữ liệu sức khỏe.
  'GET /api/registration-switch',
  'PUT /api/admin/registration-switch',
  'POST /api/families',
  // SPEC-065: quản lý lời mời, không chứa hồ sơ hoặc dữ liệu sức khỏe.
  'POST /api/invitations/accept',
  'POST /api/invitations/inspect',
  'POST /api/admin/founding-invitations',
  'DELETE /api/admin/founding-invitations/:id',
  'GET /api/family/invitations',
  'GET /api/family/invitations/current',
  'POST /api/family/invitations',
  'POST /api/family/invitations/:id/replace',
  'DELETE /api/family/invitations/:id',
  // SPEC-066: thao tác quản lý, không trả dữ liệu sức khỏe; TC-789 kiểm khác nhà riêng.
  'GET /api/family/members',
  'PATCH /api/family/members/:targetAccountId',
  // SPEC-062: đặt lại mật khẩu; kiểm chéo gia đình tại resetMemberPasswordRoutes.int.test.ts.
  'POST /api/family/members/:targetAccountId/password-reset',
  // SPEC-067: tự thao tác; kiểm dữ liệu/ID nhà cũ và DTO strict tại leaveHousehold.int.test.ts.
  'POST /api/family/leave',
  // SPEC-068: trao quyền; probe chéo gia đình tại ownershipOffers.int.test.ts.
  'GET /api/family/ownership-offers/current',
  'POST /api/family/ownership-offers',
  'POST /api/family/ownership-offers/:id/decision',
  'DELETE /api/family/ownership-offers/:id',
  // SPEC-069: xoá nhà; probe chéo gia đình tại familyDeletionRequests.int.test.ts.
  'GET /api/family/deletion-request/current',
  'POST /api/family/deletion-request',
  'DELETE /api/family/deletion-request',
  'GET /api/legal/current',
  'POST /api/me/legal-acceptances',
  'POST /api/me/local-credential',
  'POST /api/me/password',
  // SPEC-073: tự xoá tài khoản, không nhận ID tài nguyên; kiểm nhà cũ tại accountDeletionRoutes.int.test.ts.
  'POST /api/me/account-deletion',
  // Chỉ đánh dấu đã xem tour theo tài khoản, không chứa dữ liệu sức khỏe.
  'POST /api/me/onboarding-completion',
  'PATCH /api/me/email',
  'POST /api/me/email-verifications',
  'POST /api/auth/email-verifications/confirm',
  'POST /api/auth/password-reset-requests',
  'POST /api/auth/password-resets',
  'GET /api/health',
  'GET /api/auth/login',
  'GET /api/auth/callback',
  'GET /api/auth/google/login',
  'GET /api/auth/google/callback',
  'GET /api/auth/google/pending',
  'POST /api/auth/google/pending-invite',
  'GET /api/auth/google/pending-invite',
  'DELETE /api/auth/google/pending-invite',
  'POST /api/auth/google/complete',
  'POST /api/auth/logout',
  'POST /api/auth/register',
  'POST /api/auth/password-login',
  'GET /api/me',
  'GET /api/me/push-config',
  'PUT /api/me/push-subscription',
  'DELETE /api/me/push-subscription',
  'POST /api/me/push-test',
  // F07: tài khoản liên kết đọc/rút đồng thuận của hồ sơ mình; chỉ tên, trạng thái, không trả dữ liệu sức khỏe.
  'GET /api/me/consent',
  'POST /api/me/consent/withdraw',
  // SPEC-050: chỉ đổi liên kết tài khoản, hồ sơ lấy từ phiên.
  'POST /api/me/profile-link/unlink',
  // SPEC-050: ngoại lệ hẹp BR-003, chỉ id và tên; TC-564 so khóa JSON chính xác.
  'GET /api/admin/families/:familyId/profiles',
  'PUT /api/admin/families/:familyId/profiles/:profileId/linked-account',
  'GET /api/admin/families',
  // SPEC-076/077: nhật ký quản lý và số đếm không định danh, không trả dữ liệu sức khỏe.
  'GET /api/admin/audit-events',
  'GET /api/admin/stats',
  'GET /api/admin/accounts',
  // SPEC-075: chi tiết giới hạn năm trường, không trả dữ liệu sức khỏe.
  'GET /api/admin/accounts/:id',
  'POST /api/admin/accounts/:id/lock',
  'POST /api/admin/accounts/:id/unlock',
  // SPEC-041: cấu hình OCR toàn hệ thống, không chứa ảnh/kết quả sức khỏe.
  'GET /api/admin/ai-billing',
  'GET /api/admin/scan-quotas',
  'POST /api/admin/scan-quota-grants',
  'GET /api/family/scan-quota',
  'GET /api/admin/ai-routing',
  'PUT /api/admin/ai-routing',
  'GET /api/admin/extraction-cap',
  'PUT /api/admin/extraction-cap',
  // SPEC-030: chỉ số đếm (byte, số ảnh) của gia đình phiên, không chứa bản ghi sức khỏe.
  'GET /api/family/usage',
];
