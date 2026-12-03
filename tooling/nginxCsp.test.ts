import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkGa4CspHeader } from '../scripts/ops/checkGa4Csp.js';

const readNginxConf = () => readFileSync(new URL('../apps/web/nginx.conf', import.meta.url), 'utf8');

function extractLocationBlocks(nginx: string): Array<{ header: string; body: string }> {
  const blocks: Array<{ header: string; body: string }> = [];
  const pattern = /^[ \t]{4}(location\s+[^{]+\{)([\s\S]*?)^\s{4}\}/gm;
  for (const match of nginx.matchAll(pattern)) {
    blocks.push({ header: match[1]!.trim(), body: match[2]! });
  }
  return blocks;
}

function extractCspDirectives(cspValue: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const part of cspValue.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [name, ...values] = trimmed.split(/\s+/);
    directives.set(name!, values);
  }
  return directives;
}

describe('TC-962: CSP trong apps/web/nginx.conf (SPEC-088, BR-089)', () => {
  it('TC-962: server và mọi location có add_header đều khai báo Content-Security-Policy chuẩn', () => {
    const nginx = readNginxConf();
    const cspMatches = [...nginx.matchAll(/add_header\s+Content-Security-Policy\s+"([^"]+)"\s+always\s*;/g)];
    expect(cspMatches.length).toBeGreaterThanOrEqual(2);

    const expectedCsp = cspMatches[0]![1]!;
    for (const match of cspMatches) {
      expect(match[1]).toBe(expectedCsp);
    }

    const locations = extractLocationBlocks(nginx);
    expect(locations.length).toBeGreaterThanOrEqual(9);
    const locationsWithHeaders = locations.filter((block) => /\badd_header\b/.test(block.body));
    expect(locationsWithHeaders.length).toBeGreaterThanOrEqual(9);
    for (const block of locationsWithHeaders) {
      expect(block.body, `Thiếu CSP trong ${block.header}`).toContain(
        `add_header Content-Security-Policy "${expectedCsp}" always;`,
      );
    }

    expect(checkGa4CspHeader(expectedCsp)).toEqual({ ok: true, missing: [] });

    const directives = extractCspDirectives(expectedCsp);
    expect(directives.get('default-src')).toEqual(["'none'"]);
    expect(directives.get('script-src')).toEqual([
      "'self'",
      "'wasm-unsafe-eval'",
      'https://www.googletagmanager.com',
    ]);
    expect(directives.get('script-src')).not.toContain("'unsafe-inline'");
    expect(directives.get('script-src')).not.toContain("'unsafe-eval'");
    expect(directives.get('script-src')).not.toContain('*');
    expect(directives.get('script-src')).not.toContain('http:');
    expect(directives.get('script-src')).not.toContain('https:');
    expect(directives.get('style-src')).toEqual(["'self'", "'unsafe-inline'"]);
    expect(directives.get('img-src')).toEqual([
      "'self'",
      'blob:',
      'data:',
      'https://www.google-analytics.com',
      'https://*.google-analytics.com',
    ]);
    expect(directives.get('font-src')).toEqual(["'self'"]);
    expect(directives.get('connect-src')).toEqual([
      "'self'",
      'https://www.google-analytics.com',
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
    ]);
    expect(directives.get('worker-src')).toEqual(["'self'"]);
    expect(directives.get('manifest-src')).toEqual(["'self'"]);
    expect(directives.get('base-uri')).toEqual(["'none'"]);
    expect(directives.get('object-src')).toEqual(["'none'"]);
    expect(directives.get('frame-src')).toEqual(["'none'"]);
    expect(directives.get('frame-ancestors')).toEqual(["'none'"]);
    expect(directives.get('form-action')).toEqual(["'self'"]);
  });
});
