import type { OpenAPIHono } from '@hono/zod-openapi';
import { extractionPayloadSchema } from '@angia/contracts';
import type { Context } from 'hono';
import { requireMain } from '@src/shared/auth/presentation/requireMain.js';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { binarySecurityHeaders } from '@src/shared/http/binarySecurityHeaders.js';
import {
  createBinaryStreamGuard,
  type BinaryStreamLimitsConfig,
} from '@src/shared/http/createBinaryStreamGuard.js';
import { errorJson } from '@src/shared/http/errorResponse.js';
import { approveDocument } from '../application/approveDocument.js';
import { getDocumentReview } from '../application/getDocumentReview.js';
import { listDocuments } from '../application/listDocuments.js';
import { openDocumentImage } from '../application/openDocumentImage.js';
import type { ObjectReader, ReviewRepository } from '../application/reviewPorts.js';
import {
  approveDocumentRoute,
  documentImageRoute,
  documentReviewRoute,
  listDocumentsRoute,
} from './reviewRouteDefinitions.js';
import { toApprovedDocumentResponse } from './toApprovedDocumentResponse.js';
import { toApproveErrorJson } from './toApproveErrorJson.js';
import { toSourceDocumentResponse } from './toSourceDocumentResponse.js';

export interface ReviewDependencies {
  repository: ReviewRepository;
  reader: ObjectReader;
}

const IMAGE_PER_MINUTE_DEFAULT = 60;
const IMAGE_MAX_CONCURRENT_DEFAULT = 6;
const IMAGE_BUSY_RETRY_AFTER_SECONDS = 5;

const familyOf = (c: { get(key: 'session'): AppEnv['Variables']['session'] }) => c.get('session')!.family!.id;

async function serveDocumentImage(
  c: Context<AppEnv>,
  deps: ReviewDependencies,
  documentId: string,
  imageGuard: ReturnType<typeof createBinaryStreamGuard>,
) {
  const session = c.get('session')!;
  const guarded = await imageGuard.run(session.account.id, async (hold) => {
    const result = await openDocumentImage(deps.repository, deps.reader, {
      familyId: session.family!.id,
      documentId,
    });
    if (!result.ok) return { kind: 'error' as const, code: result.code };
    return { kind: 'stream' as const, value: result.value, body: hold(result.value.body) };
  });
  if (!guarded.ok) {
    c.header('Retry-After', String(guarded.retryAfterSeconds));
    return c.json(...errorJson(guarded.code));
  }
  if (guarded.value.kind === 'error') return c.json(...errorJson(guarded.value.code));
  c.header('Content-Type', guarded.value.value.contentType);
  if (guarded.value.value.contentLength !== undefined) {
    c.header('Content-Length', String(guarded.value.value.contentLength));
  }
  return c.body(guarded.value.body, 200);
}

export function registerReviewRoutes(
  app: OpenAPIHono<AppEnv>,
  deps: ReviewDependencies,
  limits?: BinaryStreamLimitsConfig,
): void {
  const imageGuard = createBinaryStreamGuard({
    route: 'document-image',
    perMinute: limits?.imagePerMinute ?? IMAGE_PER_MINUTE_DEFAULT,
    maxConcurrent: limits?.imageMaxConcurrent ?? IMAGE_MAX_CONCURRENT_DEFAULT,
    retryAfterSeconds: IMAGE_BUSY_RETRY_AFTER_SECONDS,
    ...(limits?.now ? { now: limits.now } : {}),
  });
  app.use('/api/source-documents', requireMain());
  app.use('/api/source-documents/*', requireMain());
  app.use('/api/source-documents/:id/image', binarySecurityHeaders());
  app.openapi(listDocumentsRoute, async (c) => {
    const { status, ...filter } = c.req.valid('query');
    const statuses = status === undefined ? undefined : [status].flat();
    const page = await listDocuments(deps.repository, familyOf(c), { ...filter, statuses });
    return c.json({ items: page.items.map(toSourceDocumentResponse), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(documentReviewRoute, async (c) => {
    const result = await getDocumentReview(deps.repository, familyOf(c), c.req.valid('param').id);
    if (!result.ok) return c.json(...errorJson(result.code));
    const extraction = extractionPayloadSchema.safeParse(result.value.extraction);
    const document = toSourceDocumentResponse(result.value.document);
    return c.json({ document, extraction: extraction.success ? extraction.data : null }, 200);
  });
  app.openapi(documentImageRoute, (c) => serveDocumentImage(c, deps, c.req.valid('param').id, imageGuard));
  app.openapi(approveDocumentRoute, async (c) => {
    const body = c.req.valid('json');
    const result = await approveDocument(deps.repository, {
      ...body,
      familyId: familyOf(c),
      documentId: c.req.valid('param').id,
    });
    if (result.ok) return c.json(toApprovedDocumentResponse(result.value), 200);
    return c.json(...toApproveErrorJson(result));
  });
}
