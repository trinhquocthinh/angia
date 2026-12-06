import { z } from 'zod';
import { measurementSchema } from '../measurements/measurementSchema.js';

export const bodyMetricsSchema = z.object({
  heightCm: z.number().min(30).max(250).multipleOf(0.1).nullish(),
  weightKg: z.number().min(1).max(300).multipleOf(0.1).nullish(),
});

// BR-019/020/021 được kiểm tra bằng checkMeasurement ở Application để giữ mã lỗi nghiệp vụ.
export const initialMeasurementSchema = z.object({
  bloodPressure: z
    .object({
      systolic: measurementSchema.shape.systolic.unwrap(),
      diastolic: measurementSchema.shape.diastolic.unwrap(),
      pulse: measurementSchema.shape.pulse.optional(),
    })
    .optional(),
  bloodGlucose: z
    .object({
      value: measurementSchema.shape.glucoseValue.unwrap(),
      unit: measurementSchema.shape.glucoseUnit.unwrap().optional(),
    })
    .optional(),
  confirmOutOfRange: z.boolean().optional(),
});
