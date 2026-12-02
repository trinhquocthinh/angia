import { createRoute } from '@hono/zod-openapi';
import {
  completeGoogleSignupRequestSchema,
  completeGoogleSignupResponseSchema,
  errorResponseSchema,
  googlePendingSignupResponseSchema,
} from '@angia/contracts';

const error = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorResponseSchema } },
});

const redirectResponse = { 302: { description: 'Chuyển hướng' } } as const;

export const googleLoginRoute = createRoute({
  method: 'get',
  path: '/api/auth/google/login',
  tags: ['auth'],
  summary: 'Chuyển hướng sang Google OIDC (Code + PKCE S256)',
  responses: redirectResponse,
});

export const googleCallbackRoute = createRoute({
  method: 'get',
  path: '/api/auth/google/callback',
  tags: ['auth'],
  summary: 'Nhận code từ Google OIDC, đăng nhập/liên kết hoặc chuyển bước hoàn tất đăng ký',
  responses: redirectResponse,
});

export const googlePendingRoute = createRoute({
  method: 'get',
  path: '/api/auth/google/pending',
  tags: ['auth'],
  summary: 'Đọc thông tin email và tên từ phiên chờ hoàn tất đăng ký Google',
  responses: {
    200: {
      description: 'Thông tin Google đang chờ xác nhận tạo tài khoản',
      content: { 'application/json': { schema: googlePendingSignupResponseSchema } },
    },
    401: error('ERR_UNAUTHENTICATED: thiếu hoặc hết hạn phiên chờ đăng ký Google'),
  },
});

export const googleCompleteRoute = createRoute({
  method: 'post',
  path: '/api/auth/google/complete',
  tags: ['auth'],
  summary: 'Hoàn tất tạo tài khoản mới từ Google OIDC (tuổi, pháp lý, lời mời)',
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: completeGoogleSignupRequestSchema } },
    },
  },
  responses: {
    201: {
      description: 'Tài khoản đã tạo và cookie phiên angia_session đã đặt',
      content: { 'application/json': { schema: completeGoogleSignupResponseSchema } },
    },
    401: error('ERR_UNAUTHENTICATED: phiên chờ Google không hợp lệ hoặc đã hết hạn'),
    403: error(
      'ERR_FORBIDDEN: sai Origin/JSON; ERR_REGISTRATION_CLOSED; ERR_ACCOUNT_LOCKED: tài khoản bị khoá',
    ),
    404: error('ERR_NOT_FOUND: lời mời không tồn tại hoặc đã hết hạn'),
    409: error('ERR_DELETION_PENDING; ERR_EMAIL_TAKEN; ERR_LEGAL_VERSION_OUTDATED'),
    422: error('ERR_VALIDATION: dữ liệu không hợp lệ'),
    429: error(
      'ERR_RATE_LIMITED: attempt 10/5 phút/IP; quota account mới trượt dùng chung 2/5 phút, 5/giờ, 10/24 giờ/IP',
    ),
    503: error('ERR_AUTH_UNAVAILABLE: kho giới hạn đăng ký gián đoạn'),
  },
});
