import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LabSeries, MeasurementPage, MeasurementSeries } from '@angia/contracts';
import { expectCrossFamilyDenied } from '@src/shared/test/expectCrossFamilyDenied.js';
import { linkAccount } from '@src/shared/test/seedSelfProfileData.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';
import {
  seedAllSixClinicalTables,
  setupEncryptedClinicalFamilies,
} from '@src/shared/test/seedSixClinicalTables.js';

const ENC1_RE = /^enc1\.1\.[A-Za-z0-9_-]{38,}$/;
const HMAC1_RE = /^hmac1\.[0-9a-f]{64}$/;

describe('Mã hóa sinh tồn, xét nghiệm, sổ đau và self-scope (TC-947/948/953/958)', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp();
  });
  afterAll(async () => t?.stop());

  async function assertDbCiphertext(profileId: string, painIssueId: string) {
    const meas = (
      await t.owner.query(
        'SELECT kind, measured_time, systolic, diastolic, pulse, glucose_value, glucose_unit FROM measurements WHERE health_profile_id=$1',
        [profileId],
      )
    ).rows;
    const bp = meas.filter((r) => r.kind === 'blood_pressure');
    const gl = meas.find((r) => r.kind === 'blood_glucose')!;
    expect(bp.some((r) => ENC1_RE.test(r.measured_time ?? ''))).toBe(true);
    expect(bp[0].systolic).toMatch(ENC1_RE);
    expect(bp[0].diastolic).toMatch(ENC1_RE);
    expect(bp[0].pulse).toMatch(ENC1_RE);
    expect(gl.glucose_value).toMatch(ENC1_RE);
    expect(gl.glucose_unit).toMatch(ENC1_RE);
    const labs = (
      await t.owner.query(
        'SELECT test_name, test_name_normalized, value, facility FROM lab_results WHERE health_profile_id=$1 ORDER BY result_date',
        [profileId],
      )
    ).rows;
    expect(labs).toHaveLength(3);
    expect(labs[0].test_name).toMatch(ENC1_RE);
    expect(labs[0].test_name_normalized).toMatch(HMAC1_RE);
    expect(new Set(labs.map((r) => r.test_name_normalized)).size).toBe(2);
    expect(labs[0].value).toMatch(ENC1_RE);
    expect(labs[0].facility).toMatch(ENC1_RE);
    const temp = (
      await t.owner.query('SELECT celsius FROM temperature_readings WHERE health_profile_id=$1', [profileId])
    ).rows[0];
    expect(temp.celsius).toMatch(ENC1_RE);
    const issue = (
      await t.owner.query('SELECT region, side, title, location_hmac FROM pain_issues WHERE id=$1', [
        painIssueId,
      ])
    ).rows[0];
    expect(issue.region).toMatch(ENC1_RE);
    expect(issue.side).toMatch(ENC1_RE);
    expect(issue.title).toMatch(ENC1_RE);
    expect(issue.location_hmac).toMatch(HMAC1_RE);
    const entry = (
      await t.owner.query('SELECT level, note FROM pain_entries WHERE pain_issue_id=$1', [painIssueId])
    ).rows[0];
    expect(entry.level).toMatch(ENC1_RE);
    expect(entry.note).toMatch(ENC1_RE);
    const ex = (
      await t.owner.query('SELECT name, prescriber, note FROM exercise_notes WHERE pain_issue_id=$1', [
        painIssueId,
      ])
    ).rows[0];
    expect(ex.name).toMatch(ENC1_RE);
    expect(ex.prescriber).toMatch(ENC1_RE);
    expect(ex.note).toMatch(ENC1_RE);
  }

  it('TC-947 & TC-958: lưu ciphertext 6 bảng, sort/lookup/cursor RAM, cô lập nhà và chặn tráo owner_id', async () => {
    const f = await setupEncryptedClinicalFamilies(t);
    const { yesterday, twoDaysAgo, painIssueId } = await seedAllSixClinicalTables(t, f);
    await assertDbCiphertext(f.p1.id, painIssueId);

    const p1Page1 = (await (
      await t.call(f.mainA, 'GET', `/api/health-profiles/${f.p1.id}/measurements?limit=2`)
    ).json()) as MeasurementPage;
    expect(p1Page1.items.map((m) => m.measuredTime)).toEqual(['07:15', null]);
    const p1Page2 = (await (
      await t.call(
        f.mainA,
        'GET',
        `/api/health-profiles/${f.p1.id}/measurements?limit=2&cursor=${p1Page1.nextCursor}`,
      )
    ).json()) as MeasurementPage;
    expect(p1Page2.items[0]!.glucoseValue).toBe(6.4);

    const bpSeries = (await (
      await t.call(
        f.mainA,
        'GET',
        `/api/health-profiles/${f.p1.id}/measurements/series?kind=blood_pressure&from=${twoDaysAgo}&to=${yesterday}`,
      )
    ).json()) as MeasurementSeries;
    expect(bpSeries.points.map((p) => p.measuredTime)).toEqual([null, '07:15']);

    const labSeries = (await (
      await t.call(f.mainA, 'GET', `/api/health-profiles/${f.p1.id}/lab-result-series?testName=duong%20huyet`)
    ).json()) as LabSeries[];
    expect(labSeries).toHaveLength(1);
    expect(labSeries[0]!.results.map((r) => r.value)).toEqual(['6.4', '6.1']);

    const dupPain = await t.call(f.mainA, 'POST', `/api/health-profiles/${f.p1.id}/pain-issues`, {
      region: 'knee',
      side: 'left',
      firstEntry: { level: 5 },
    });
    expect(dupPain.status).toBe(409);
    expect(await dupPain.json()).toMatchObject({
      error: { code: 'ERR_PAIN_ISSUE_EXISTS', details: { existingIssueId: painIssueId } },
    });

    const painListRes = await t.call(f.mainA, 'GET', `/api/health-profiles/${f.p1.id}/pain-issues`);
    expect(await painListRes.json()).toMatchObject({
      issues: [{ id: painIssueId, lastEntry: { level: 6 }, title: 'Đau khớp gối', exerciseCount: 1 }],
    });
    const summaryRes = await t.call(
      f.mainA,
      'GET',
      `/api/health-profiles/${f.p1.id}/visit-summary?from=${twoDaysAgo}&to=${yesterday}`,
    );
    expect(await summaryRes.json()).toMatchObject({
      latestLabResults: expect.arrayContaining([
        expect.objectContaining({ testName: 'HbA1c', value: '6.8' }),
        expect.objectContaining({ testName: '\u200BĐường Huyết'.normalize('NFD'), value: '6.1' }),
      ]),
      painIssues: [expect.objectContaining({ region: 'knee', side: 'left' })],
    });
    const tl = (await (
      await t.call(f.mainA, 'GET', `/api/health-profiles/${f.p1.id}/timeline?limit=3`)
    ).json()) as {
      items: unknown[];
      nextCursor: string | null;
    };
    expect(tl.items).toHaveLength(3);
    expect(
      (
        await t.call(
          f.mainA,
          'GET',
          `/api/health-profiles/${f.p1.id}/timeline?limit=10&cursor=${tl.nextCursor}`,
        )
      ).status,
    ).toBe(200);

    for (const suffix of [
      'measurements',
      `measurements/series?kind=blood_pressure&from=${twoDaysAgo}&to=${yesterday}`,
      'lab-result-series',
      `temperatures?from=${twoDaysAgo}&to=${yesterday}`,
      'pain-issues',
      `visit-summary?from=${twoDaysAgo}&to=${yesterday}`,
      'timeline',
    ]) {
      await expectCrossFamilyDenied(
        () => t.call(f.mainB, 'GET', `/api/health-profiles/${f.p1.id}/${suffix}`),
        () => t.call(f.mainB, 'GET', `/api/health-profiles/${randomUUID()}/${suffix}`),
      );
    }

    const p1Lab = (
      await t.owner.query('SELECT id, value FROM lab_results WHERE health_profile_id=$1 LIMIT 1', [f.p1.id])
    ).rows[0];
    const p2Lab = (
      await t.owner.query('SELECT id, value FROM lab_results WHERE health_profile_id=$1 LIMIT 1', [f.p2.id])
    ).rows[0];
    await t.owner.query('UPDATE lab_results SET value=$1 WHERE id=$2', [p1Lab.value, p2Lab.id]);
    try {
      const tampered = await t.call(f.mainA, 'GET', `/api/health-profiles/${f.p2.id}/lab-result-series`);
      expect(tampered.status).toBe(500);
      expect(await tampered.text()).not.toContain('9.9');
    } finally {
      await t.owner.query('UPDATE lab_results SET value=$1 WHERE id=$2', [p2Lab.value, p2Lab.id]);
    }
  });

  it('TC-948 & TC-953: kiểm miền ngữ nghĩa trước khi mã hóa và đọc/ghi qua withSelfScope', async () => {
    const f = await setupEncryptedClinicalFamilies(t);
    const { yesterday, twoDaysAgo, painIssueId } = await seedAllSixClinicalTables(t, f);

    const badBp = await t.call(f.mainA, 'POST', `/api/health-profiles/${f.p1.id}/manual-records`, {
      type: 'device_reading',
      data: {
        type: 'device_reading',
        measuredAt: yesterday,
        measuredTime: null,
        kind: 'blood_pressure',
        systolic: 110,
        diastolic: 120,
        pulse: 72,
        glucoseValue: null,
        glucoseUnit: null,
      },
    });
    expect(badBp.status).toBe(422);
    expect(await badBp.json()).toMatchObject({ error: { code: 'ERR_BP_INVALID' } });

    const badTemp = await t.call(f.mainA, 'POST', `/api/health-profiles/${f.p1.id}/temperatures`, {
      celsius: 55.0,
      measuredAt: `${yesterday}T15:00:00+07:00`,
      confirmOutOfRange: true,
    });
    expect(badTemp.status).toBe(422);
    expect(
      (
        await t.call(f.mainA, 'POST', `/api/health-profiles/${f.p1.id}/pain-issues/${painIssueId}/entries`, {
          level: 11,
          recordedAt: `${yesterday}T15:00:00+07:00`,
        })
      ).status,
    ).toBe(422);

    const member = await t.session(f.famA, 'member', 'Bà Lan App');
    await linkAccount(t, member.accountId, f.p1.id);
    for (const path of [
      `/api/me/profile/measurements/series?kind=blood_pressure&from=${twoDaysAgo}&to=${yesterday}`,
      '/api/me/profile/lab-result-series?testName=HbA1c',
      `/api/me/profile/temperatures?from=${twoDaysAgo}&to=${yesterday}`,
      '/api/me/profile/timeline',
      '/api/me/profile/pain-issues',
    ]) {
      expect((await t.call(member, 'GET', path)).status, path).toBe(200);
    }

    const selfPain = await t.call(member, 'POST', '/api/me/profile/pain-issues', {
      region: 'lower_back',
      side: 'center',
      title: 'Đau thắt lưng',
      firstEntry: { level: 4, recordedAt: `${yesterday}T10:00:00+07:00` },
    });
    expect(selfPain.status).toBe(201);
    const selfIssueId = ((await selfPain.json()) as { id: string }).id;
    expect(
      (
        await t.call(member, 'POST', `/api/me/profile/pain-issues/${selfIssueId}/resolve`, {
          resolvedOn: yesterday,
        })
      ).status,
    ).toBe(200);
    expect(
      (await t.call(member, 'POST', `/api/me/profile/pain-issues/${selfIssueId}/reopen`, {})).status,
    ).toBe(200);
  });
});
