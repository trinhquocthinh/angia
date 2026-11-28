import { createRoute } from '@hono/zod-openapi';
import { errorResponseSchema } from '@angia/contracts';

export const postOnboardingCompletionRoute = createRoute({
  method: 'post',
  path: '/api/me/onboarding-completion',
  tags: ['guide'],
  summary: 'Đánh dấu tài khoản đã xem hoặc bỏ qua tour lần đầu',
  responses: {
    204: { description: 'Đã lưu mốc hoàn tất tour lần đầu' },
    401: {
      description: 'ERR_UNAUTHENTICATED: cần đăng nhập',
      content: { 'application/json': { schema: errorResponseSchema } },
    },
    403: {
      description: 'Chưa có nhà, CSRF sai, cần đổi mật khẩu hoặc đồng ý điều khoản mới',
      content: { 'application/json': { schema: errorResponseSchema } },
    },
  },
});
