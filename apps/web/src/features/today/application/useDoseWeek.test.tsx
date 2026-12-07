import type { DoseWeek } from '@angia/contracts';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { useDoseConfirmation } from '@src/features/doseConfirmations/application/useDoseConfirmation';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { doseWeekQueryKey } from './doseWeekKey';
import type { TodayRepository } from './ports';
import { memberSession, pendingNoonSlot, sampleDoseWeek, session } from './todayTestFixture.test-helper';
import { useDoseWeek } from './useDoseWeek';

const clients: QueryClient[] = [];

function setup(repository: TodayRepository, context: ProfileSession = session) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  clients.push(client);
  function read(from?: string, current = context) {
    let query!: ReturnType<typeof useDoseWeek>;
    let action!: ReturnType<typeof useDoseConfirmation>;
    function Probe() {
      query = useDoseWeek(repository, current, from);
      action = useDoseConfirmation(repository, current, pendingNoonSlot.reminderId!);
      return null;
    }
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    return { query, action };
  }
  return { client, read };
}

function createRepo(week: DoseWeek = sampleDoseWeek): TodayRepository {
  return {
    getFamilyWeek: async () => week,
    getSelfWeek: async () => week,
    listForProfile: async () => [],
    confirm: async () => undefined,
    undo: async () => undefined,
  };
}

describe('Hook liều trong tuần (SPEC-089)', () => {
  afterEach(() => {
    for (const client of clients.splice(0)) client.clear();
  });

  it('SPEC-089: main gọi route cả nhà, tài khoản liên kết gọi route tự xem và truyền from', async () => {
    const calls: string[] = [];
    const repo: TodayRepository = {
      ...createRepo(),
      getFamilyWeek: async (from) => {
        calls.push(`family:${from ?? 'current'}`);
        return sampleDoseWeek;
      },
      getSelfWeek: async (from) => {
        calls.push(`self:${from ?? 'current'}`);
        return sampleDoseWeek;
      },
    };
    const mainSetup = setup(repo, session);
    await mainSetup.read().query.refetch();
    await mainSetup.read('2026-12-14').query.refetch();

    const memberSetup = setup(repo, memberSession);
    await memberSetup.read().query.refetch();
    await memberSetup.read('2026-12-14').query.refetch();

    expect(calls).toEqual(['family:current', 'family:2026-12-14', 'self:current', 'self:2026-12-14']);
  });

  it('SPEC-089: cô lập cache theo tài khoản, gia đình, vai trò và tuần', () => {
    const { client, read } = setup(createRepo(), session);
    client.setQueryData(doseWeekQueryKey(session, undefined), sampleDoseWeek);
    expect(read(undefined, session).query.data).toEqual(sampleDoseWeek);
    expect(read('2026-12-14', session).query.data).toBeUndefined();
    expect(read(undefined, memberSession).query.data).toBeUndefined();
    expect(
      read(undefined, { ...session, family: { id: 'other', name: 'Nhà khác', isOwner: false } }).query.data,
    ).toBeUndefined();
    expect(read(undefined, { ...session, family: null }).query.enabled).toBe(false);
  });

  it('SPEC-089: sau khi xác nhận Đã dùng sẽ làm mới lại dữ liệu tuần từ API', async () => {
    let current = sampleDoseWeek;
    const repo: TodayRepository = {
      ...createRepo(),
      getFamilyWeek: async () => current,
      confirm: async () => {
        current = {
          ...sampleDoseWeek,
          days: sampleDoseWeek.days.map((day, index) =>
            index !== 0
              ? day
              : {
                  ...day,
                  profiles: day.profiles.map((profile) =>
                    profile.displayName !== 'Bà ngoại'
                      ? profile
                      : {
                          ...profile,
                          slots: [
                            {
                              ...pendingNoonSlot,
                              canConfirm: false,
                              canUndo: true,
                              confirmation: {
                                reminderId: pendingNoonSlot.reminderId!,
                                profileId: profile.profileId,
                                date: '2026-12-07',
                                slot: 'noon',
                                confirmedBy: { accountId: 'a', displayName: 'Minh Anh' },
                                confirmedAt: '2026-12-07T05:35:00.000Z',
                              },
                            },
                          ],
                        },
                  ),
                },
          ),
        };
      },
    };
    const { client, read } = setup(repo, session);
    await read().query.refetch();
    const key = doseWeekQueryKey(session, undefined);
    const query = client.getQueryCache().find({ queryKey: key })!;
    const observer = new QueryObserver(client, { queryKey: query.queryKey, queryFn: query.options.queryFn! });
    const unsubscribe = observer.subscribe(() => undefined);
    try {
      await read().action.confirm();
      const updated = read().query.data?.days[0]?.profiles.find((p) => p.displayName === 'Bà ngoại');
      expect(updated?.slots[0]?.canConfirm).toBe(false);
      expect(updated?.slots[0]?.confirmation?.confirmedBy.displayName).toBe('Minh Anh');
    } finally {
      unsubscribe();
    }
  });
});
