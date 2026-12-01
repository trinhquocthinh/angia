import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import type { FetchCurrentLegal } from './ports';
import {
  useGoogleRegistrationForm,
  type FetchGooglePending,
  type SubmitGoogleRegistration,
} from './useGoogleRegistrationForm';

const legal = {
  terms: {
    id: '11111111-1111-4111-8111-111111111111',
    kind: 'terms' as const,
    version: '1',
    publishedAt: '2026-11-01T00:00:00Z',
    material: true,
    url: '/terms',
  },
  privacy: {
    id: '22222222-2222-4222-8222-222222222222',
    kind: 'privacy' as const,
    version: '1',
    publishedAt: '2026-11-01T00:00:00Z',
    material: true,
    url: '/privacy',
  },
};
const clients: QueryClient[] = [];
afterEach(() => {
  clients.forEach((client) => client.clear());
  clients.length = 0;
  vi.unstubAllGlobals();
});

function setupModel(
  submitGoogle: SubmitGoogleRegistration,
  pendingData = { email: 'lan@gmail.com', displayName: 'Cô Lan' },
) {
  const client = new QueryClient();
  clients.push(client);
  client.setQueryData(['account-legal'], { ok: true, data: legal }, { updatedAt: Date.now() + 60_000 });
  client.setQueryData(
    ['account-google-pending'],
    { ok: true, data: pendingData },
    { updatedAt: Date.now() + 60_000 },
  );
  const fetchPending: FetchGooglePending = async () => ({ ok: true, data: pendingData });
  const fetchLegal: FetchCurrentLegal = async () => ({ ok: true, data: legal });
  const success = vi.fn(async () => undefined);
  let model!: ReturnType<typeof useGoogleRegistrationForm>;
  function Probe() {
    model = useGoogleRegistrationForm(fetchPending, submitGoogle, fetchLegal, success);
    return null;
  }
  renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  model.form.subscribe({ formState: {}, callback: () => undefined });
  model.form.setValue('displayName', 'Cô Lan');
  model.form.setValue('ageConfirmed', true);
  model.form.setValue('legalAgreed', true);
  return { model, success };
}

it('gửi displayName, ageConfirmed và legalAcceptance khi hoàn tất đăng ký Google', async () => {
  const submit = vi.fn<SubmitGoogleRegistration>().mockResolvedValue({
    ok: true,
    data: {
      account: { id: 'acc-g', displayName: 'Cô Lan', familyId: null },
      session: { csrfToken: 'csrf', expiresAt: '2026-12-01T00:00:00Z' },
    },
  });
  const { model, success } = setupModel(submit);
  await model.submit();
  expect(submit).toHaveBeenCalledWith({
    displayName: 'Cô Lan',
    ageConfirmed: true,
    legalAcceptance: {
      termsVersionId: legal.terms.id,
      privacyVersionId: legal.privacy.id,
    },
  });
  expect(success).toHaveBeenCalledOnce();
});

it('bắt lỗi ERR_LEGAL_VERSION_OUTDATED và ERR_VALIDATION vào đúng trường', async () => {
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => cb());
  const current = { ...legal, terms: { ...legal.terms, id: '33333333-3333-4333-8333-333333333333' } };
  const { model: outdatedModel } = setupModel(async () => ({
    ok: false,
    code: 'ERR_LEGAL_VERSION_OUTDATED',
    current,
  }));
  await outdatedModel.submit();
  expect(outdatedModel.form.getValues('legalAgreed')).toBe(false);

  const { model: ageModel } = setupModel(async () => ({
    ok: false,
    code: 'ERR_VALIDATION',
    field: 'ageConfirmed',
  }));
  await ageModel.submit();
  expect(ageModel.form.getFieldState('ageConfirmed').error?.message).toBe(
    'Dữ liệu gửi lên không đúng định dạng quy định.',
  );
});
