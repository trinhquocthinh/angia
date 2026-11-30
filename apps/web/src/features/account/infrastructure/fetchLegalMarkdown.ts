import type { FetchLegalMarkdown } from '../application/ports';
import { parseLegalFileParam } from '../domain/legalReaderPath';

export const fetchLegalMarkdown: FetchLegalMarkdown = async (file) => {
  const safeFile = parseLegalFileParam(file);
  if (!safeFile) return { ok: false, code: 'ERR_NOT_FOUND', status: 400 };
  try {
    const response = await fetch(`/legal/${safeFile}`, {
      credentials: 'omit',
      headers: { Accept: 'text/plain' },
    });
    if (!response.ok) {
      return {
        ok: false,
        code: response.status === 404 ? 'ERR_NOT_FOUND' : 'UNKNOWN',
        status: response.status,
      };
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('text/plain')) {
      return { ok: false, code: 'UNKNOWN', status: response.status };
    }
    return { ok: true, data: await response.text() };
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
};
