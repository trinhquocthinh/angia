import { expect, it } from 'vitest';
import sharp from 'sharp';
import { buildFakeDocuments } from './buildFakeDocuments.js';
import { renderFakeDocumentImage } from './renderFakeDocumentImage.js';

it('vẽ năm ảnh JPEG hợp lệ, phân biệt nội dung và không cần mạng', async () => {
  const images = await Promise.all(
    buildFakeDocuments('2026-12-05').map((document) => renderFakeDocumentImage(document.imageLines)),
  );
  for (const image of images) {
    expect(await sharp(image).metadata()).toMatchObject({ format: 'jpeg', width: 1000, height: 700 });
    expect((await sharp(image).raw().toBuffer()).length).toBe(1000 * 700 * 3);
  }
  expect(new Set(images.map((image) => image.toString('base64'))).size).toBe(5);
});
