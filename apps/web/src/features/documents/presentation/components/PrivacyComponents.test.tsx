import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrivacyCanvas } from './PrivacyCanvas';
const noop = () => undefined;
describe('Giao diện trình che ảnh trên máy', () => {
  it('TC-219: khung thao tác hiện ảnh trên máy (object URL) và overlay hình chữ nhật', () => {
    const text = renderToStaticMarkup(
      <PrivacyCanvas
        src="blob:anh-tren-may"
        edits={{ rotation: 90, crop: { left: 100000, top: 0, width: 800000, height: 1000000 }, masks: [] }}
        mode="mask"
        disabled={false}
        onBegin={noop}
        onRectangle={noop}
        onPreview={noop}
      />,
    );
    expect(text).toContain('src="blob:anh-tren-may"');
    expect(text).not.toContain('/api/');
    expect(text).toContain('aria-label="Vùng chỉnh ảnh"');
    expect(text).toContain('viewBox="0 0 1000000 1000000"');
  });
});
