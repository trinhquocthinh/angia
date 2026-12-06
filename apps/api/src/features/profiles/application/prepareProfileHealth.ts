import { medicationToday } from '@src/features/medications/application/medicationToday.js';
import { checkMeasurement } from '../../measurements/domain/checkMeasurement.js';
import type { NewMeasurement } from '../../measurements/domain/Measurement.js';
import { validBodyMetrics } from '../domain/validBodyMetrics.js';
import type { NewProfile, ProfileOutcome } from '../domain/HealthProfile.js';

type InitialRow = Omit<NewMeasurement, 'healthProfileId'>;

export function prepareProfileHealth(input: NewProfile, at: Date): ProfileOutcome<InitialRow[]> {
  if (!validBodyMetrics(input)) return { ok: false, code: 'ERR_VALIDATION' };
  const measuredOn = medicationToday(() => at);
  const initial = input.initialMeasurement;
  if (
    (!input.consent && (input.heightCm != null || input.weightKg != null || initial !== undefined)) ||
    (initial !== undefined && Number(measuredOn.slice(0, 4)) - input.birthYear < 60)
  ) {
    return { ok: false, code: 'ERR_VALIDATION' };
  }
  const measuredTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  const common = {
    measuredOn,
    measuredTime,
    sourceDocumentId: null,
    manualWithoutSource: true,
    systolic: null,
    diastolic: null,
    pulse: null,
    glucoseValue: null,
    glucoseUnit: null,
  };
  const rows: InitialRow[] = [];
  if (initial?.bloodPressure)
    rows.push({
      ...common,
      kind: 'blood_pressure',
      ...initial.bloodPressure,
      pulse: initial.bloodPressure.pulse ?? null,
    });
  if (initial?.bloodGlucose)
    rows.push({
      ...common,
      kind: 'glucose',
      glucoseValue: initial.bloodGlucose.value,
      glucoseUnit: initial.bloodGlucose.unit ?? null,
    });
  for (const row of rows) {
    const check = checkMeasurement(row, initial?.confirmOutOfRange === true);
    if (!check.ok) return check;
  }
  return { ok: true, value: rows };
}
