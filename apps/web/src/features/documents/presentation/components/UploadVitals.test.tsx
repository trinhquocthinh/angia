import type * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HealthProfile } from '@src/features/profiles/application/ports';
import type * as ProfileChoicesModule from './ProfileChoices';
import type { QuickProfilePickDialog } from './QuickProfilePickDialog';
import type { UploadQueuePanel } from './UploadQueuePanel';
import { UploadWorkspace } from './UploadWorkspace';

const harness = vi.hoisted(() => ({
  slots: [] as unknown[],
  cursor: 0,
  submit: vi.fn(),
  choices: null as React.ComponentProps<typeof ProfileChoicesModule.ProfileChoices> | null,
  panel: null as React.ComponentProps<typeof UploadQueuePanel> | null,
  picker: null as React.ComponentProps<typeof QuickProfilePickDialog> | null,
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useState: (initial: unknown) => {
    const slot = harness.cursor++;
    if (!(slot in harness.slots)) harness.slots[slot] = initial;
    return [
      harness.slots[slot],
      (value: unknown) => {
        harness.slots[slot] = value;
      },
    ];
  },
}));
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({
    to,
    params,
    search,
    ...props
  }: React.ComponentProps<'a'> & {
    to: string;
    params?: { profileId: string };
    search?: { type?: string };
  }) => (
    <a
      {...props}
      href={to.replace('$profileId', params?.profileId ?? '') + (search?.type ? `?type=${search.type}` : '')}
    />
  ),
}));
vi.mock('../../application/useUploadQueue', () => ({
  useUploadQueue: () => ({
    items: [],
    submit: harness.submit,
    summary: { total: 1, ready: 1, done: 0, active: 0, needsRedaction: 0, failed: 0 },
  }),
}));
vi.mock('./ProfileChoices', async (original) => {
  const actual = await original<typeof ProfileChoicesModule>();
  return {
    ProfileChoices: (props: React.ComponentProps<typeof ProfileChoicesModule.ProfileChoices>) => {
      harness.choices = props;
      return <actual.ProfileChoices {...props} />;
    },
  };
});
vi.mock('./UploadQueuePanel', () => ({
  UploadQueuePanel: (props: React.ComponentProps<typeof UploadQueuePanel>) => {
    harness.panel = props;
    return null;
  },
}));
vi.mock('./QuickProfilePickDialog', () => ({
  QuickProfilePickDialog: (props: React.ComponentProps<typeof QuickProfilePickDialog>) => {
    harness.picker = props;
    return null;
  },
}));
const adult = {
  id: 'adult',
  displayName: 'Mẹ',
  birthYear: 1986,
  vitalsEnabled: null,
  consentStatus: 'confirmed',
} as HealthProfile;
const child = { ...adult, id: 'child', displayName: 'Bé', birthYear: new Date().getFullYear() - 5 };
const props = {
  uploader: {} as React.ComponentProps<typeof UploadWorkspace>['uploader'],
  csrfToken: 'csrf',
  usage: null,
  profiles: [adult, child],
  loading: false,
  error: false,
  retry: vi.fn(),
  suggester: null,
};
function render(
  profiles = props.profiles,
  initial: { initialProfileId?: string; initialType?: 'prescription' | 'lab_result' | 'device_reading' } = {},
) {
  harness.cursor = 0;
  return renderToStaticMarkup(<UploadWorkspace {...props} profiles={profiles} {...initial} />);
}
afterEach(() => {
  harness.slots = [];
  harness.submit.mockClear();
});

describe('TC-447 — đổi hồ sơ khi tải ảnh', () => {
  it('bỏ Máy đo cá nhân khi chọn trẻ và gửi null; quay về người lớn không khôi phục loại cũ', () => {
    render();
    harness.choices!.onProfile('adult');
    render();
    harness.choices!.onType('device_reading');
    render();
    harness.choices!.onProfile('child');
    expect(render()).not.toContain('Máy đo cá nhân');
    expect(harness.choices!.declaredType).toBeNull();
    harness.panel!.onSubmit();
    expect(harness.submit).toHaveBeenCalledExactlyOnceWith('child', null);
    harness.choices!.onProfile('adult');
    expect(render()).toContain('Máy đo cá nhân');
    expect(harness.choices!.declaredType).toBeNull();
  });
  it('giữ đơn thuốc khi đổi hồ sơ; trẻ bật theo dõi cho chọn máy đo', () => {
    render();
    harness.choices!.onProfile('adult');
    render();
    harness.choices!.onType('prescription');
    render();
    harness.choices!.onProfile('child');
    render();
    expect(harness.choices!.declaredType).toBe('prescription');
    expect(render([adult, { ...child, vitalsEnabled: true }])).toContain('Máy đo cá nhân');
  });
  it('hồ sơ cập nhật từ nền không gửi lựa chọn máy đo đã bị ẩn', () => {
    render();
    harness.choices!.onProfile('adult');
    render();
    harness.choices!.onType('device_reading');
    render();
    const html = render([{ ...adult, birthYear: child.birthYear }]);
    expect(html).not.toContain('Máy đo cá nhân');
    harness.panel!.onSubmit();
    expect(harness.submit).toHaveBeenCalledExactlyOnceWith('adult', null);
  });
});

it('TC-447 — trẻ bật theo dõi giữ lựa chọn máy đo và gửi đúng loại', () => {
  const profiles = [adult, { ...child, vitalsEnabled: true }];
  render(profiles);
  harness.choices!.onProfile('adult');
  render(profiles);
  harness.choices!.onType('device_reading');
  render(profiles);
  harness.choices!.onProfile('child');
  expect(render(profiles)).toContain('Máy đo cá nhân');
  expect(harness.choices!.declaredType).toBe('device_reading');
  harness.panel!.onSubmit();
  expect(harness.submit).toHaveBeenCalledExactlyOnceWith('child', 'device_reading');
});

it('nhập tay đơn thuốc dùng hồ sơ đã chọn hoặc hồ sơ duy nhất đã đồng thuận', () => {
  expect(render()).not.toContain('href="/profiles/');
  harness.choices!.onProfile('child');
  expect(render()).toContain('href="/profiles/child/manual?type=prescription"');
  harness.choices!.onProfile('adult');
  expect(render()).toContain('href="/profiles/adult/manual?type=prescription"');
  harness.slots = [];
  expect(render([adult])).toContain('Nhập tay đơn thuốc');
  expect(render([adult])).toContain('href="/profiles/adult/manual?type=prescription"');
  harness.slots = [];
  expect(render([{ ...adult, consentStatus: 'invited' }])).not.toContain('href="/profiles/');
});

describe('SPEC-008 & BR-049 — ngữ cảnh ?profileId và ?type ban đầu ở /upload', () => {
  it('chọn sẵn hồ sơ confirmed và loại hợp lệ; bỏ qua hồ sơ chưa confirmed hoặc không tồn tại', () => {
    const pending = {
      ...adult,
      id: 'pending',
      displayName: 'Ông',
      consentStatus: 'pending',
    } as HealthProfile;
    render([], { initialProfileId: 'adult', initialType: 'prescription' });
    expect(harness.choices!.profileId).toBeNull();
    render([adult, child], { initialProfileId: 'adult', initialType: 'prescription' });
    expect(harness.choices!.profileId).toBe('adult');
    expect(harness.choices!.declaredType).toBe('prescription');
    harness.choices!.onProfile('child');
    render([adult, child], { initialProfileId: 'adult', initialType: 'prescription' });
    expect(harness.choices!.profileId).toBe('child');

    harness.slots = [];
    render([adult, pending], { initialProfileId: 'pending', initialType: 'lab_result' });
    expect(harness.choices!.profileId).toBeNull();
    expect(harness.choices!.declaredType).toBe('lab_result');

    harness.slots = [];
    render([adult], { initialProfileId: 'missing' });
    expect(harness.choices!.profileId).toBeNull();
  });

  it('BR-049: lọc device_reading về null với trẻ < 16 tuổi và không tự khôi phục khi đổi sang người lớn', () => {
    const html = render([adult, child], { initialProfileId: 'child', initialType: 'device_reading' });
    expect(html).not.toContain('Máy đo cá nhân');
    expect(harness.choices!.profileId).toBe('child');
    expect(harness.choices!.declaredType).toBeNull();
    harness.panel!.onSubmit();
    expect(harness.submit).toHaveBeenCalledExactlyOnceWith('child', null);

    harness.choices!.onProfile('adult');
    render([adult, child], { initialProfileId: 'child', initialType: 'device_reading' });
    expect(harness.choices!.declaredType).toBeNull();
  });

  it('BR-049: chọn trẻ < 16 tuổi ngay lúc gửi qua QuickProfilePickDialog gửi null thay vì device_reading', () => {
    render([adult, child], { initialType: 'device_reading' });
    expect(harness.choices!.profileId).toBeNull();
    expect(harness.choices!.declaredType).toBe('device_reading');
    harness.panel!.onPickProfile!();
    render([adult, child], { initialType: 'device_reading' });
    harness.picker!.onChooseAndSubmit('child');
    expect(harness.submit).toHaveBeenCalledExactlyOnceWith('child', null);
  });
});
