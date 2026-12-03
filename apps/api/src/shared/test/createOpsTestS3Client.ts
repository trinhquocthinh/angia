import {
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListMultipartUploadsCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';

export interface StoredOpsObject {
  body: Uint8Array;
  contentType: string;
}

interface MultipartStub {
  Key: string;
  UploadId: string;
}

async function readStreamBytes(body: unknown): Promise<Uint8Array> {
  if (body instanceof Uint8Array) return new Uint8Array(body);
  const chunks: Uint8Array[] = [];
  for await (const chunk of body as AsyncIterable<Uint8Array>) chunks.push(Buffer.from(chunk));
  return new Uint8Array(Buffer.concat(chunks));
}

export function createOpsTestS3Client() {
  const objects = new Map<string, StoredOpsObject>();
  const multiparts: MultipartStub[] = [];

  const handleListObjects = (cmd: ListObjectsV2Command) => {
    const prefix = cmd.input.Prefix ?? '';
    const keys = [...objects.keys()].filter((k) => k.startsWith(prefix)).sort();
    const maxKeys = cmd.input.MaxKeys ?? 1000;
    const startIdx = cmd.input.ContinuationToken ? Number(cmd.input.ContinuationToken) : 0;
    const page = keys.slice(startIdx, startIdx + maxKeys);
    const nextIdx = startIdx + page.length;
    return {
      Contents: page.map((Key) => ({ Key, Size: objects.get(Key)!.body.byteLength })),
      IsTruncated: nextIdx < keys.length,
      ...(nextIdx < keys.length ? { NextContinuationToken: String(nextIdx) } : {}),
    };
  };

  const client = {
    send: async (cmd: unknown) => {
      if (cmd instanceof PutObjectCommand) {
        const bytes = await readStreamBytes(cmd.input.Body);
        objects.set(cmd.input.Key!, {
          body: bytes,
          contentType: cmd.input.ContentType ?? 'application/octet-stream',
        });
        return {};
      }
      if (cmd instanceof GetObjectCommand) {
        const entry = objects.get(cmd.input.Key!);
        if (!entry) throw new NoSuchKey({ message: 'missing', $metadata: {} });
        const rangeMatch = /^bytes=(\d+)-(\d+)$/.exec(cmd.input.Range ?? '');
        const slice = rangeMatch
          ? entry.body.subarray(Number(rangeMatch[1]), Number(rangeMatch[2]) + 1)
          : entry.body;
        return {
          Body: Object.assign(Readable.from([slice]), {
            transformToWebStream: () => Readable.toWeb(Readable.from([slice])),
          }),
          ContentType: entry.contentType,
          ContentLength: slice.byteLength,
        };
      }
      if (cmd instanceof DeleteObjectCommand) {
        objects.delete(cmd.input.Key!);
        return {};
      }
      if (cmd instanceof ListObjectsV2Command) return handleListObjects(cmd);
      if (cmd instanceof ListMultipartUploadsCommand) {
        return { Uploads: [...multiparts], IsTruncated: false };
      }
      if (cmd instanceof AbortMultipartUploadCommand) {
        const idx = multiparts.findIndex((m) => m.Key === cmd.input.Key && m.UploadId === cmd.input.UploadId);
        if (idx >= 0) multiparts.splice(idx, 1);
        return {};
      }
      throw new Error('Unsupported S3 command in ops test');
    },
  } as unknown as S3Client;

  return { client, objects, multiparts };
}
