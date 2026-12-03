import { expect } from 'vitest';
import type { HealthProfile } from '@angia/contracts';
import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { vietnamDate } from '@src/shared/test/createFiniteCourse.js';
import type { ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

type Families = Awaited<ReturnType<typeof setupEncryptedClinicalFamilies>>;

export async function setupEncryptedClinicalFamilies(t: ProfileTestApp) {
  const famA = await t.family();
  const mainA = await t.session(famA, 'main', 'Cô Lan');
  const famB = await t.family();
  const mainB = await t.session(famB);
  const makeProfile = async (displayName: string, birthYear = 1958) => {
    const p = (await (
      await t.call(mainA, 'POST', '/api/health-profiles', { displayName, birthYear })
    ).json()) as HealthProfile;
    await confirmConsentByAttestation(t, mainA, p.id);
    return p;
  };
  return { famA, mainA, mainB, p1: await makeProfile('Bà Lan'), p2: await makeProfile('Ông Bình') };
}

const saveManual = async (
  t: ProfileTestApp,
  mainA: Families['mainA'],
  profileId: string,
  type: string,
  data: object,
) =>
  expect(
    (await t.call(mainA, 'POST', `/api/health-profiles/${profileId}/manual-records`, { type, data })).status,
  ).toBe(200);

async function seedMeas(t: ProfileTestApp, f: Families, twoDaysAgo: string, yesterday: string) {
  const common = { type: 'device_reading', pulse: 72, glucoseValue: null, glucoseUnit: null };
  await saveManual(t, f.mainA, f.p1.id, 'device_reading', {
    ...common,
    measuredAt: yesterday,
    measuredTime: '07:15',
    kind: 'blood_pressure',
    systolic: 132,
    diastolic: 84,
  });
  await saveManual(t, f.mainA, f.p1.id, 'device_reading', {
    ...common,
    measuredAt: yesterday,
    measuredTime: null,
    kind: 'blood_pressure',
    systolic: 128,
    diastolic: 80,
    pulse: 70,
  });
  await saveManual(t, f.mainA, f.p1.id, 'device_reading', {
    type: 'device_reading',
    measuredAt: twoDaysAgo,
    measuredTime: '06:30',
    kind: 'glucose',
    systolic: null,
    diastolic: null,
    pulse: null,
    glucoseValue: 6.4,
    glucoseUnit: 'mmol/L',
  });
}

async function seedLabs(t: ProfileTestApp, f: Families, twoDaysAgo: string, yesterday: string) {
  await saveManual(t, f.mainA, f.p1.id, 'lab_result', {
    type: 'lab_result',
    resultDate: twoDaysAgo,
    facility: 'BV Bạch Mai',
    items: [{ testName: 'Đường Huyết', value: '6.4', unit: 'mmol/L', referenceRange: '3.9 - 6.4' }],
  });
  await saveManual(t, f.mainA, f.p1.id, 'lab_result', {
    type: 'lab_result',
    resultDate: yesterday,
    facility: 'BV Đại học Y',
    items: [
      {
        testName: ' \u200BĐường Huyết '.normalize('NFD'),
        value: '6.1',
        unit: 'mmol/L',
        referenceRange: null,
      },
      { testName: 'HbA1c', value: '6.8', unit: '%', referenceRange: '4.0 - 6.0' },
    ],
  });
  await saveManual(t, f.mainA, f.p2.id, 'lab_result', {
    type: 'lab_result',
    resultDate: yesterday,
    facility: 'BV E',
    items: [{ testName: 'HbA1c', value: '9.9', unit: '%', referenceRange: null }],
  });
}

async function seedTempAndPain(t: ProfileTestApp, f: Families, yesterday: string) {
  expect(
    (
      await t.call(f.mainA, 'POST', `/api/health-profiles/${f.p1.id}/temperatures`, {
        celsius: 38.5,
        measuredAt: `${yesterday}T14:00:00+07:00`,
      })
    ).status,
  ).toBe(201);
  const painRes = await t.call(f.mainA, 'POST', `/api/health-profiles/${f.p1.id}/pain-issues`, {
    region: 'knee',
    side: 'left',
    title: 'Đau khớp gối',
    firstEntry: { level: 6, recordedAt: `${yesterday}T09:00:00+07:00`, note: 'Đau khi leo cầu thang' },
  });
  expect(painRes.status).toBe(201);
  const painIssue = (await painRes.json()) as { id: string };
  expect(
    (
      await t.call(f.mainA, 'POST', `/api/health-profiles/${f.p1.id}/pain-issues/${painIssue.id}/exercises`, {
        name: 'Co duỗi gối nhẹ',
        source: 'prescribed',
        prescriber: 'BS. Minh',
        startDate: yesterday,
        note: '10 phút mỗi sáng',
      })
    ).status,
  ).toBe(201);
  return painIssue.id;
}

export async function seedAllSixClinicalTables(t: ProfileTestApp, f: Families) {
  const yesterday = vietnamDate(-1);
  const twoDaysAgo = vietnamDate(-2);
  await seedMeas(t, f, twoDaysAgo, yesterday);
  await seedLabs(t, f, twoDaysAgo, yesterday);
  const painIssueId = await seedTempAndPain(t, f, yesterday);
  return { yesterday, twoDaysAgo, painIssueId };
}
