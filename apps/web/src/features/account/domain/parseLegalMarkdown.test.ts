import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseLegalMarkdown } from './parseLegalMarkdown';

const readLegalFile = (name: string) =>
  readFileSync(new URL(`../../../../../../legal/${name}`, import.meta.url), 'utf8');

describe('Phân tích Markdown văn bản pháp lý', () => {
  it('TC-752: bản 1.1 đổi thương hiệu giữ nguyên cấu trúc mục của bản 1.0', () => {
    for (const kind of ['terms', 'privacy'] as const) {
      const previous = parseLegalMarkdown(readLegalFile(`${kind}-v1-0.md`));
      const current = parseLegalMarkdown(readLegalFile(`${kind}-v1-1.md`));
      expect(current.title).toBe(previous.title.replace('AN GIA', 'AN GEN'));
      expect(current.metadata).toEqual(['Phiên bản: 1.1', 'Ngày có hiệu lực: 04-12-2026']);
      const renamed = previous.sections.map((item) => ({
        ...item,
        label: item.label.replace('AN GIA', 'AN GEN'),
      }));
      expect(current.sections).toEqual(renamed);
      expect(current.draftNotice).toBeNull();
    }
  });

  it('TC-752: phân tích tiêu đề, siêu dữ liệu, mục lục, bảng, danh sách và inline trong bản v1.0', () => {
    const privacy = parseLegalMarkdown(readLegalFile('privacy-v1-0.md'));
    expect(privacy.draftNotice).toBeNull();
    expect(privacy.title).toBe('CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GIA');
    expect(privacy.metadata).toEqual(['Phiên bản: 1.0', 'Ngày có hiệu lực: 30-11-2026']);
    expect(privacy.sections).toHaveLength(15);
    expect(privacy.sections[0]).toEqual({ id: 'muc-1', label: '1. Ai chịu trách nhiệm về dữ liệu của bạn' });
    expect(privacy.sections.at(-1)).toEqual({ id: 'muc-15', label: '15. Liên hệ' });

    const tables = privacy.blocks.filter((block) => block.type === 'table');
    expect(tables).toHaveLength(4);
    expect(tables[0]!.headers).toHaveLength(3);
    expect(tables[0]!.rows.length).toBeGreaterThanOrEqual(7);

    const terms = parseLegalMarkdown(readLegalFile('terms-v1-0.md'));
    expect(terms.draftNotice).toBeNull();
    expect(terms.title).toBe('ĐIỀU KHOẢN SỬ DỤNG AN GIA');
    expect(terms.sections).toHaveLength(17);
    expect(terms.sections.at(-1)).toEqual({ id: 'muc-17', label: '17. Liên hệ' });
  });

  it('TC-752: nhận diện thông báo bản nháp và tiêu đề mặc định với tệp placeholder', () => {
    const draft = parseLegalMarkdown(readLegalFile('terms-v0-2-draft.md'));
    expect(draft.draftNotice).toContain('BẢN NHÁP CHƯA ĐƯỢC LUẬT SƯ DUYỆT');
    expect(draft.title).toBe('ĐIỀU KHOẢN SỬ DỤNG AN GIA');
    expect(draft.metadata).toHaveLength(2);

    const placeholder = parseLegalMarkdown(readLegalFile('terms.md'));
    expect(placeholder.draftNotice).toContain('BẢN NHÁP CHƯA ĐƯỢC LUẬT SƯ DUYỆT');
    expect(placeholder.title).toBe('Văn bản pháp lý AN GEN');
    expect(placeholder.metadata).toEqual([]);
    expect(placeholder.blocks).toEqual([
      {
        type: 'paragraph',
        lines: [
          [{ type: 'text', value: 'Placeholder Điều khoản sử dụng. Chưa có nội dung pháp lý được duyệt.' }],
        ],
      },
    ]);
  });

  it('TC-752: phân tích in đậm, email hợp lệ và giữ nguyên thẻ HTML lạ thành văn bản thuần', () => {
    const sample = [
      '# Văn bản thử nghiệm',
      '',
      'Phiên bản: 1.0',
      '',
      'Liên hệ **AN GEN** qua <hotro@angen.famizi.vn>.',
      'Không thực thi <script>alert(1)</script> hay <img src=x onerror=1> hay <javascript:alert(1)>.',
      '',
      '## 1. Mục một',
      '',
      '### 1.1. Mục con',
      '',
      '- Mục **quan trọng** gửi <support@an-gia.vn>',
      '- Mục thường',
      '',
      '| Cột A | Cột B |',
      '| --- | --- |',
      '| Giá trị **1** | <a@b.vn> |',
    ].join('\n');

    const ast = parseLegalMarkdown(sample);
    expect(ast.blocks[0]).toEqual({
      type: 'paragraph',
      lines: [
        [
          { type: 'text', value: 'Liên hệ ' },
          { type: 'strong', value: 'AN GEN' },
          { type: 'text', value: ' qua ' },
          { type: 'email', value: 'hotro@angen.famizi.vn' },
          { type: 'text', value: '.' },
        ],
        [
          {
            type: 'text',
            value:
              'Không thực thi <script>alert(1)</script> hay <img src=x onerror=1> hay <javascript:alert(1)>.',
          },
        ],
      ],
    });
    expect(ast.blocks[1]).toEqual({ type: 'h2', id: 'muc-1', text: '1. Mục một' });
    expect(ast.blocks[2]).toEqual({ type: 'h3', text: '1.1. Mục con' });
    expect(ast.blocks[3]).toEqual({
      type: 'ul',
      items: [
        [
          { type: 'text', value: 'Mục ' },
          { type: 'strong', value: 'quan trọng' },
          { type: 'text', value: ' gửi ' },
          { type: 'email', value: 'support@an-gia.vn' },
        ],
        [{ type: 'text', value: 'Mục thường' }],
      ],
    });
    expect(ast.blocks[4]).toEqual({
      type: 'table',
      headers: [[{ type: 'text', value: 'Cột A' }], [{ type: 'text', value: 'Cột B' }]],
      rows: [
        [
          [
            { type: 'text', value: 'Giá trị ' },
            { type: 'strong', value: '1' },
          ],
          [{ type: 'email', value: 'a@b.vn' }],
        ],
      ],
    });
  });
});
