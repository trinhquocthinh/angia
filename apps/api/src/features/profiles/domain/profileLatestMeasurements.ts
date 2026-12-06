import type { Measurement } from '../../measurements/domain/Measurement.js';

// Chỉ số và thời điểm thuần túy theo BR-033; không suy ra đánh giá sức khỏe.
export function profileLatestMeasurements(bp?: Measurement, glucose?: Measurement) {
  return {
    latestBloodPressure:
      bp && bp.systolic !== null && bp.diastolic !== null
        ? {
            systolic: bp.systolic,
            diastolic: bp.diastolic,
            pulse: bp.pulse,
            measuredOn: bp.measuredOn,
            measuredTime: bp.measuredTime,
          }
        : null,
    latestBloodGlucose:
      glucose && glucose.glucoseValue !== null && glucose.glucoseUnit !== null
        ? {
            value: glucose.glucoseValue,
            unit: glucose.glucoseUnit,
            measuredOn: glucose.measuredOn,
            measuredTime: glucose.measuredTime,
          }
        : null,
  };
}
