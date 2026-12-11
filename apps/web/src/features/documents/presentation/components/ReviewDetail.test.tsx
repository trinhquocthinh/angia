import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { components } from '@src/shared/api/schema.gen';
import type { ReviewRepository, SourceDocument } from '../../application/reviewPorts';
import { DocumentImagePanel } from './DocumentImagePanel';
import { ReviewDetail } from './ReviewDetail';

const mockUseDocumentReview = vi.fn();

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));
vi.mock('../../application/useReviewWorkspace', () => ({
  useDocumentReview: (...args: unknown[]) => mockUseDocumentReview(...args),
}));

const session = {
  account: { id: 'a', displayName: 'Lan', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'f', name: 'Nhà', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
} as components['schemas']['MeContextResponse'];

const repository = {} as ReviewRepository;

function makeDocument(overrides: Partial<SourceDocument> = {}): SourceDocument {
  return {
    id: 'doc-1',
    healthProfileId: 'profile-1',
    batchId: 'batch-1',
    type: 'prescription',
    status: 'extracting',
    documentDate: '2026-11-26',
    mimeType: 'image/jpeg',
    sizeBytes: 1048576,
    hasImage: true,
    createdAt: '2026-11-26T03:00:00Z',
    ...overrides,
  };
}

function findElementByType(node: ReactNode, target: unknown): ReactElement | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElementByType(child, target);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return null;
  if (node.type === target) return node;
  return findElementByType(node.props.children, target);
}

function renderPanelKey(document: SourceDocument): string | null {
  mockUseDocumentReview.mockReturnValue({
    isPending: false,
    isError: false,
    data: { document, extraction: null },
  });
  const tree = ReviewDetail({
    repository,
    session,
    documentId: document.id,
    queue: [document],
    profileNames: new Map([['profile-1', 'Mẹ']]),
    queuePanel: null,
  });
  return findElementByType(tree, DocumentImagePanel)?.key ?? null;
}

describe('Giữ ổn định DocumentImagePanel khi trạng thái chứng từ cập nhật (SPEC-013)', () => {
  it('TC-435: giữ nguyên key theo document.id khi status chuyển extracting → pending_review → manual_entry', () => {
    expect(renderPanelKey(makeDocument({ id: 'doc-1', status: 'extracting' }))).toBe('doc-1');
    expect(renderPanelKey(makeDocument({ id: 'doc-1', status: 'pending_review' }))).toBe('doc-1');
    expect(renderPanelKey(makeDocument({ id: 'doc-1', status: 'manual_entry' }))).toBe('doc-1');
  });

  it('TC-435: đổi key khi chuyển sang chứng từ khác để reset góc xoay và trạng thái ảnh', () => {
    const first = renderPanelKey(makeDocument({ id: 'doc-1', status: 'pending_review' }));
    const second = renderPanelKey(makeDocument({ id: 'doc-2', status: 'pending_review' }));
    expect(first).toBe('doc-1');
    expect(second).toBe('doc-2');
    expect(first).not.toBe(second);
  });
});
