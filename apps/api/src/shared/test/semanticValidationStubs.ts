import { vi } from 'vitest';
import type { AsNeededDoseRepository } from '@src/features/asNeededDoses/application/ports.js';
import type { ReviewStore } from '@src/features/documents/application/reviewPorts.js';
import type { MedicationRepository } from '@src/features/medications/application/ports.js';
import type { TemperatureRepository } from '@src/features/temperatures/application/ports.js';

export const NOW = new Date('2026-12-02T03:00:00.000Z');
export const clock = () => NOW;

const confirmedProfile = async () => ({ consentStatus: 'confirmed' as const });

export const makeTemperatureRepo = (): TemperatureRepository => ({
  withFamily: (_f, work) =>
    work({
      findProfile: confirmedProfile,
      insertReading: vi.fn(),
      deleteReading: vi.fn(),
      listReadings: vi.fn(),
    }),
});

export const makeAsNeededRepo = (): AsNeededDoseRepository => ({
  withFamily: (_f, work) =>
    work({
      findProfile: confirmedProfile,
      findCourse: async () => ({
        id: 'c1',
        prescriptionItemId: 'item-1',
        slots: ['as_needed'],
        startDate: '2026-12-01',
        endDate: '2026-12-10',
        minIntervalText: null,
        userIntervalText: null,
      }),
      insertDose: vi.fn(),
      deleteDose: vi.fn(),
      listDoses: vi.fn(),
      setUserInterval: vi.fn(),
    }),
});

export const makeMedicationRepo = (): MedicationRepository => ({
  withFamily: (_f, work) =>
    work({
      findProfile: confirmedProfile,
      lockMedicationProfile: vi.fn(),
      findMedicationCourses: async () => [],
      replaceMedicationCourses: vi.fn(),
      insertMedicationCourses: vi.fn(),
    }),
});

export const makeReviewStore = () =>
  ({
    lockMedicationProfile: vi.fn(),
    lockDuplicateRecord: vi.fn(),
    findPrescriptionsOn: async () => [],
    findMedicationCourses: async () => [],
    replaceMedicationCourses: vi.fn(),
    insertPrescription: vi.fn(),
    insertMedicationCourses: vi.fn(),
  }) as unknown as ReviewStore;
