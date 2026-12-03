import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { angiae01PlaintextLength, openAngiae01ExportWebReadStream, unwrapExportDek } from '@angia/crypto';
import type { DataExportDependencies } from './ports.js';

export async function openDataExport(deps: DataExportDependencies, accountId: string, id: string) {
  const row = await deps.repository.findForOpen(accountId, id);
  if (!row || row.status !== 'ready' || !row.expiresAt || row.expiresAt <= deps.now()) return null;
  if (row.objectKey !== `exports/${id}.zip` || !row.kekId || !row.wrappedKey) return null;
  const exportKey = unwrapExportDek(deps.masterKeys, {
    exportId: row.id,
    kekId: row.kekId,
    wrappedKey: row.wrappedKey,
  });
  const object = await deps.reader.get(row.objectKey);
  if (!object) return null;
  const body = await openAngiae01ExportWebReadStream({
    source: Readable.fromWeb(object.body as NodeReadableStream<Uint8Array>),
    exportId: row.id,
    objectKey: row.objectKey,
    key: exportKey,
  });
  const contentLength =
    object.contentLength !== undefined ? angiae01PlaintextLength(object.contentLength) : undefined;
  // sv-SE cho dạng yyyy-mm-dd; ngày theo giờ Việt Nam để yêu cầu lúc 0–7 giờ sáng không lùi một ngày.
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(row.createdAt);
  const date = day.replaceAll('-', '');
  return {
    body,
    filename: `angia-du-lieu-${date}.zip`,
    ...(contentLength !== undefined ? { contentLength } : {}),
  };
}
