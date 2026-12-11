import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { DeviceReadingPayload } from '../../application/reviewPorts';
import { ReviewRequestError } from '../../application/ReviewRequestError';
import { ReadingForm } from './ReadingForm';

const payload: DeviceReadingPayload = {
  type: 'device_reading',
  measuredAt: '2026-10-05',
  measuredTime: '07:10',
  kind: 'blood_pressure',
  systolic: 261,
  diastolic: 90,
  pulse: 78,
  glucoseValue: null,
  glucoseUnit: null,
};

const props = { payload, pending: false, onSubmit: () => undefined };
const submitButton = /<button type="submit"[^>]*>/;

describe('Hộp xác nhận ngoài khoảng khả dĩ trên form máy đo (SPEC-019, BR-021)', () => {
  it('chưa có phản hồi API thì không hiện hộp xác nhận và nút Lưu bấm được', () => {
    const html = renderToStaticMarkup(<ReadingForm {...props} error={null} />);
    expect(html).not.toContain('Tôi đã đối chiếu với ảnh');
    expect(html.match(submitButton)?.[0]).not.toContain('disabled=""');
  });

  it('TC-082: API chặn tâm thu 261 thì đánh dấu đúng ô, hiện hộp xác nhận và khóa nút Lưu', () => {
    const error = new ReviewRequestError('Ngoài khoảng', 422, 'ERR_OUT_OF_RANGE_UNCONFIRMED', ['systolic']);
    const html = renderToStaticMarkup(<ReadingForm {...props} error={error} />);
    expect(html).toContain('Số <strong>tâm thu</strong> nằm ngoài khoảng giá trị máy đo thường ghi nhận.');
    expect(html).toContain('Tôi đã đối chiếu với ảnh, số đo đúng như trên máy');
    expect(html).toMatch(/id="systolic" aria-invalid="true"/);
    expect(html).not.toMatch(/id="diastolic" aria-invalid="true"/);
    expect(html.match(submitButton)?.[0]).toContain('disabled=""');
    expect(html).not.toContain('Ngoài khoảng');
  });

  it('BR-033: lời nhắc trung tính, không đánh giá cao/thấp/bất thường', () => {
    const error = new ReviewRequestError('x', 422, 'ERR_OUT_OF_RANGE_UNCONFIRMED', ['glucoseValue']);
    const html = renderToStaticMarkup(<ReadingForm {...props} error={error} />).toLowerCase();
    for (const word of ['cao', 'thấp', 'bất thường', 'nguy hiểm']) expect(html).not.toContain(word);
  });

  it('lỗi khác của API hiện nguyên thông báo, không hiện hộp xác nhận', () => {
    const error = new ReviewRequestError('Chứng từ đã được duyệt.', 409, 'ERR_INVALID_STATE_TRANSITION');
    const html = renderToStaticMarkup(<ReadingForm {...props} error={error} />);
    expect(html).toContain('Chứng từ đã được duyệt.');
    expect(html).not.toContain('Tôi đã đối chiếu với ảnh');
  });

  it('ô số không bị đơn vị che: đơn vị nằm cạnh ô nhập, lưới 3 cột theo bề rộng khung form', () => {
    const html = renderToStaticMarkup(<ReadingForm {...props} error={null} />);
    // Cột form hẹp (màn duyệt) vẫn xếp 1 cột cho tới khi khung đủ rộng — container query, không theo viewport.
    expect(html).toMatch(/class="@container"/);
    expect(html).toContain('@md:grid-cols-3');
    // Đơn vị không chồng lên ô (không absolute + padding cố định); ô nhập co giãn phần còn lại.
    expect(html).not.toContain('pr-20');
    expect(html).toMatch(/<input id="systolic"[^>]*class="[^"]*min-w-0 flex-1/);
  });

  it('TC-082 / BR-021: nhập tay không có ảnh (hasImage=false) dùng câu cảnh báo kiểm tra máy đo và không nhắc ảnh', () => {
    const error = new ReviewRequestError('Ngoài khoảng', 422, 'ERR_OUT_OF_RANGE_UNCONFIRMED', ['systolic']);
    const html = renderToStaticMarkup(<ReadingForm {...props} manual hasImage={false} error={error} />);
    expect(html).toContain(
      'Số <strong>tâm thu</strong> nằm ngoài khoảng giá trị máy đo thường ghi nhận. Vui lòng kiểm tra lại để tránh gõ nhầm chữ số.',
    );
    expect(html).toContain('Tôi đã kiểm tra lại, số đo đúng như trên máy');
    expect(html.toLowerCase()).not.toContain('ảnh');
  });

  it('TC-056: khi nhập tay không có ảnh có đơn vị đường huyết đã nhớ thì chọn sẵn và hiện ghi chú rõ ràng', () => {
    const glucosePayload: DeviceReadingPayload = {
      ...payload,
      kind: 'glucose',
      systolic: null,
      diastolic: null,
      pulse: null,
      glucoseValue: null,
      glucoseUnit: null,
    };
    const html = renderToStaticMarkup(
      <ReadingForm
        payload={glucosePayload}
        manual
        hasImage={false}
        defaultGlucoseUnit="mg/dL"
        pending={false}
        error={null}
        onSubmit={() => undefined}
      />,
    );
    expect(html).toContain('<option value="mg/dL" selected="">mg/dL</option>');
    expect(html).toContain('Đơn vị đã nhớ từ lần nhập trước; vui lòng kiểm tra lại theo máy đo.');
  });
});
