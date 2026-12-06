export function buildDemoMedications(days: number) {
  return [
    {
      name: 'Amlodipin mẫu 5 mg',
      strength: '5 mg',
      slots: ['morning'],
      durationDays: days + 28,
      longTerm: false,
      minIntervalText: null,
    },
    {
      name: 'Metformin mẫu 500 mg',
      strength: '500 mg',
      slots: ['morning', 'evening'],
      durationDays: days + 28,
      longTerm: false,
      minIntervalText: null,
    },
    {
      name: 'Paracetamol mẫu',
      strength: '500 mg',
      slots: ['as_needed'],
      durationDays: null,
      longTerm: true,
      minIntervalText: 'Cách 4-6 giờ',
    },
  ].map((m) => ({ ...m, quantityPerDose: '1', doseUnit: 'viên' }));
}
