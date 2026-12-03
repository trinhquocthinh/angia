import { createRoute, z } from '@hono/zod-openapi';
import {
  approveDocumentRequestSchema,
  courseConflictErrorResponseSchema,
  approvedDocumentResponseSchema,
  documentListQuerySchema,
  documentReviewResponseSchema,
  errorResponseSchema,
  sourceDocumentPageSchema,
} from '@angia/contracts';

const error = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorResponseSchema } },
});
const guarded = {
  401: error('ERR_UNAUTHENTICATED'),
  403: error('ERR_FORBIDDEN: cần main cùng gia đình (và CSRF với lệnh đột biến)'),
};
const idParam = z.object({ id: z.uuid() });

export const listDocumentsRoute = createRoute({
  method: 'get',
  path: '/api/source-documents',
  tags: ['documents'],
  summary:
    'Danh sách chứng từ của gia đình theo bộ lọc, mới nhất trước, phân trang cursor; lọc theo lô thì theo ngày chứng từ tăng dần và trả cả lô',
  request: { query: documentListQuerySchema },
  responses: {
    200: {
      description: 'Một trang chứng từ; nextCursor null khi hết',
      content: { 'application/json': { schema: sourceDocumentPageSchema } },
    },
    ...guarded,
    422: error('ERR_VALIDATION: limit ngoài 1–100 hoặc cursor không phải UUID'),
  },
});

export const documentReviewRoute = createRoute({
  method: 'get',
  path: '/api/source-documents/{id}/review',
  tags: ['documents'],
  summary: 'Chứng từ kèm bản trích xuất mới nhất để điền form đối soát',
  request: { params: idParam },
  responses: {
    200: {
      description: 'Dữ liệu duyệt',
      content: { 'application/json': { schema: documentReviewResponseSchema } },
    },
    ...guarded,
    404: error('ERR_NOT_FOUND'),
    409: error('ERR_CONSENT_REQUIRED: hồ sơ chưa đồng thuận hoặc đã rút đồng thuận'),
    429: error('ERR_RATE_LIMITED: quá giới hạn tần suất tải ảnh chứng từ'),
    503: error('ERR_UPLOAD_BUSY | ERR_ENCRYPTION_KEY_UNAVAILABLE'),
  },
});

export const documentImageRoute = createRoute({
  method: 'get',
  path: '/api/source-documents/{id}/image',
  tags: ['documents'],
  summary: 'Ảnh chứng từ đã che định danh',
  request: {
    params: idParam,
  },
  responses: {
    200: {
      description: 'Ảnh',
      content: { 'image/jpeg': { schema: z.string().meta({ type: 'string', format: 'binary' }) } },
    },
    ...guarded,
    404: error('ERR_NOT_FOUND'),
    409: error('ERR_CONSENT_REQUIRED: hồ sơ chưa đồng thuận hoặc đã rút đồng thuận'),
    429: error('ERR_RATE_LIMITED: quá giới hạn tần suất tải ảnh chứng từ'),
    503: error('ERR_UPLOAD_BUSY | ERR_ENCRYPTION_KEY_UNAVAILABLE'),
  },
});

export const approveDocumentRoute = createRoute({
  method: 'post',
  path: '/api/source-documents/{id}/approve',
  tags: ['documents'],
  summary: 'Phê duyệt bản đối soát: số đo máy, đơn thuốc hoặc phiếu xét nghiệm',
  request: {
    params: idParam,
    body: { required: true, content: { 'application/json': { schema: approveDocumentRequestSchema } } },
  },
  responses: {
    200: {
      description: 'Chứng từ approved và dữ liệu lâm sàng đã lưu',
      content: { 'application/json': { schema: approvedDocumentResponseSchema } },
    },
    ...guarded,
    404: error('ERR_NOT_FOUND'),
    409: {
      ...error(
        'ERR_INVALID_STATE_TRANSITION, ERR_CONSENT_REQUIRED, ERR_DUPLICATE_UNCONFIRMED (details.duplicateOf, recordDate, facility, savedAt), ERR_COURSE_CONFLICT_UNRESOLVED (details.conflicts)',
      ),
      content: {
        'application/json': { schema: z.union([errorResponseSchema, courseConflictErrorResponseSchema]) },
      },
    },
    422: error(
      'ERR_DOCUMENT_DATE_REQUIRED, ERR_BP_INVALID, ERR_GLUCOSE_UNIT_REQUIRED, ERR_OUT_OF_RANGE_UNCONFIRMED (details.fields), ERR_DOSE_INFO_MISSING (details.invalidItemIndexes), ERR_VALIDATION',
    ),
  },
});
