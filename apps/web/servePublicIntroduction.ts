import type { Connect } from 'vite';

/** Điều hướng chuẩn hóa đường dẫn /gioi-thieu trên Vite dev/preview khớp với cấu hình nginx.conf. */
export function servePublicIntroduction(): Connect.NextHandleFunction {
  return (request, response, next) => {
    const rawUrl = request.url ?? '';
    const queryIndex = rawUrl.indexOf('?');
    const pathname = queryIndex >= 0 ? rawUrl.slice(0, queryIndex) : rawUrl;
    const search = queryIndex >= 0 ? rawUrl.slice(queryIndex) : '';

    if (pathname === '/gioi-thieu/' || pathname === '/gioi-thieu.html') {
      response.statusCode = 301;
      response.setHeader('Location', `/gioi-thieu${search}`);
      response.end();
      return;
    }

    if (pathname === '/gioi-thieu' && (request.method === 'GET' || request.method === 'HEAD')) {
      request.url = `/gioi-thieu.html${search}`;
    }

    next();
  };
}
