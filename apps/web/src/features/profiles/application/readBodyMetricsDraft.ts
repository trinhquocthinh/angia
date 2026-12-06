// BR-090: kiểm tra định dạng chiều cao (30–250 cm) và cân nặng (1–300 kg), tối đa 1 chữ số thập phân.
const ONE_DECIMAL = /^\d+([.,]\d)?$/;

export type BodyMetricsErrors = {
  heightCm?: string;
  weightKg?: string;
};

type ParsedMetric = { ok: true; value: number | null } | { ok: false; message: string };

function parseOneDecimal(raw: string, min: number, max: number, label: string, unit: string): ParsedMetric {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, value: null };
  if (!ONE_DECIMAL.test(trimmed)) {
    return { ok: false, message: `${label} từ ${min} đến ${max} ${unit} (tối đa 1 số lẻ).` };
  }
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return { ok: false, message: `${label} từ ${min} đến ${max} ${unit} (tối đa 1 số lẻ).` };
  }
  return { ok: true, value: parsed };
}

export function readBodyMetricsDraft(
  heightRaw: string,
  weightRaw: string,
  mode: 'create' | 'edit',
): {
  body: { heightCm?: number | null; weightKg?: number | null } | null;
  errors: BodyMetricsErrors;
} {
  const height = parseOneDecimal(heightRaw, 30, 250, 'Chiều cao', 'cm');
  const weight = parseOneDecimal(weightRaw, 1, 300, 'Cân nặng', 'kg');
  const errors: BodyMetricsErrors = {};
  if (!height.ok) errors.heightCm = height.message;
  if (!weight.ok) errors.weightKg = weight.message;
  if (!height.ok || !weight.ok) return { body: null, errors };
  if (mode === 'edit') {
    return { body: { heightCm: height.value, weightKg: weight.value }, errors };
  }
  return {
    body: {
      ...(height.value !== null ? { heightCm: height.value } : {}),
      ...(weight.value !== null ? { weightKg: weight.value } : {}),
    },
    errors,
  };
}
