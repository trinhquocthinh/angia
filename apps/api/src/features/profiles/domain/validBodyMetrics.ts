// BR-090: khoảng kiểm tra lỗi nhập liệu; không phải ngưỡng đánh giá sức khỏe.
export function validBodyMetrics(input: {
  heightCm?: number | null | undefined;
  weightKg?: number | null | undefined;
}): boolean {
  const valid = (value: number | null | undefined, min: number, max: number) =>
    value == null ||
    (Number.isFinite(value) && value >= min && value <= max && Number(value.toFixed(1)) === value);
  return valid(input.heightCm, 30, 250) && valid(input.weightKg, 1, 300);
}
