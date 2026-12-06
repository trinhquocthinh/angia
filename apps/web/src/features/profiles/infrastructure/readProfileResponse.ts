import { ProfileRequestError } from '../application/ProfileRequestError';

type ErrorBody = {
  error?: { message?: string; code?: string; details?: { fields?: unknown } };
};

const readFields = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

export async function readProfileResponse<T>(result: {
  data?: T;
  response: Response;
  error?: unknown;
}): Promise<T> {
  if (result.response.ok && result.data !== undefined) return result.data;
  const body = result.error as ErrorBody | undefined;
  throw new ProfileRequestError(
    result.response.status < 500 && body?.error?.message
      ? body.error.message
      : 'Không thể tải hoặc lưu hồ sơ. Vui lòng thử lại.',
    result.response.status,
    body?.error?.code,
    readFields(body?.error?.details?.fields),
  );
}
