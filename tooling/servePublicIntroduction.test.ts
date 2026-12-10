import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import { servePublicIntroduction } from '../apps/web/servePublicIntroduction.js';

function runMiddleware(url: string, method = 'GET') {
  const middleware = servePublicIntroduction();
  const req = { url, method } as IncomingMessage;
  const headers: Record<string, string> = {};
  let ended = false;
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    end() {
      ended = true;
    },
  } as unknown as ServerResponse;
  const next = vi.fn();
  middleware(req, res, next);
  return { req, res, headers, ended, next };
}

describe('servePublicIntroduction middleware local', () => {
  it('chuyển hướng 301 từ /gioi-thieu/ và /gioi-thieu.html về /gioi-thieu kèm query', () => {
    for (const input of ['/gioi-thieu/', '/gioi-thieu.html', '/gioi-thieu/?utm=1']) {
      const result = runMiddleware(input);
      expect(result.res.statusCode).toBe(301);
      expect(result.headers['location']).toBe(input.includes('?utm=1') ? '/gioi-thieu?utm=1' : '/gioi-thieu');
      expect(result.ended).toBe(true);
      expect(result.next).not.toHaveBeenCalled();
    }
  });

  it('viết lại URL nội bộ /gioi-thieu sang /gioi-thieu.html cho GET và HEAD', () => {
    for (const method of ['GET', 'HEAD']) {
      const result = runMiddleware('/gioi-thieu?ref=social', method);
      expect(result.req.url).toBe('/gioi-thieu.html?ref=social');
      expect(result.next).toHaveBeenCalledOnce();
    }
  });

  it('bỏ qua các đường dẫn khác để SPA và tệp tĩnh hoạt động bình thường', () => {
    const result = runMiddleware('/register');
    expect(result.req.url).toBe('/register');
    expect(result.next).toHaveBeenCalledOnce();
  });
});
