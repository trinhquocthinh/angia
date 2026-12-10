import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTemperatureForm } from './useTemperatureForm';

function setup(pending = false) {
  const save = vi.fn(async () => 'saved' as const);
  let state: ReturnType<typeof useTemperatureForm> | undefined;
  function Probe() {
    state = useTemperatureForm(pending, save);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  state!.form.register('celsius');
  state!.form.register('measuredAt');
  return { state: state!, save };
}
describe('Điều khiển form nhiệt độ', () => {
  afterEach(() => vi.useRealTimers());

  it('TC-500: mặc định điền sẵn giờ Việt Nam Bây giờ và cho phép sửa', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-03T17:30:00.000Z'));
    const { state, save } = setup();
    expect(state.form.getValues('measuredAt')).toBe('2026-11-04T00:30');
    state.form.setValue('celsius', '37,2');
    state.form.setValue('measuredAt', '2026-11-03T20:15');
    await state.submit();
    expect(save).toHaveBeenCalledWith({
      celsius: 37.2,
      measuredAt: '2026-11-03T13:15:00.000Z',
      confirmOutOfRange: false,
    });
  });

  it('TC-500: nhập dấu phẩy, gửi giờ Việt Nam và chưa xác nhận mặc định', async () => {
    const { state, save } = setup();
    state.form.setValue('celsius', '38,46');
    state.form.setValue('measuredAt', '2020-01-01T13:50');
    await state.submit();
    expect(save).toHaveBeenCalledWith({
      celsius: 38.46,
      measuredAt: '2020-01-01T06:50:00.000Z',
      confirmOutOfRange: false,
    });
  });
  it('TC-501: dữ liệu sai và đang gửi không gọi lưu', async () => {
    const invalid = setup();
    invalid.state.form.setValue('celsius', '51');
    invalid.state.form.setValue('measuredAt', '2020-01-01T13:50');
    await invalid.state.submit();
    expect(invalid.save).not.toHaveBeenCalled();
    expect(invalid.state.form.getFieldState('celsius').error?.message).toContain('25,0');
    const busy = setup(true);
    busy.state.form.setValue('celsius', '38,5');
    busy.state.form.setValue('measuredAt', '2020-01-01T13:50');
    await busy.state.submit();
    expect(busy.save).not.toHaveBeenCalled();
  });
});
