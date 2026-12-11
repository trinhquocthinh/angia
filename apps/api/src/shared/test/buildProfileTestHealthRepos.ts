import { createDoseWeekRepository } from '@src/features/doseWeek/infrastructure/createDoseWeekRepository.js';
import type { HealthMasterKeyRing } from '@angia/crypto';
import { createAdherenceRepository } from '@src/features/adherence/infrastructure/createAdherenceRepository.js';
import { createAsNeededDoseRepository } from '@src/features/asNeededDoses/infrastructure/createAsNeededDoseRepository.js';
import { createDocumentEntryRepository } from '@src/features/documents/infrastructure/createDocumentEntryRepository.js';
import { createDoseConfirmationRepository } from '@src/features/doseConfirmations/infrastructure/createDoseConfirmationRepository.js';
import { createLabResultRepository } from '@src/features/labResults/infrastructure/createLabResultRepository.js';
import { createMeasurementRepository } from '@src/features/measurements/infrastructure/createMeasurementRepository.js';
import { createMedicationRepository } from '@src/features/medications/infrastructure/createMedicationRepository.js';
import { createMyConsentRepository } from '@src/features/myConsent/infrastructure/createMyConsentRepository.js';
import { createMyReminderRepository } from '@src/features/myReminders/infrastructure/createMyReminderRepository.js';
import { createMyRevisitReminderRepository } from '@src/features/myRevisitReminders/infrastructure/createMyRevisitReminderRepository.js';
import { createPainJournalDependencies } from '@src/features/painJournal/infrastructure/createPainJournalDependencies.js';
import { createPrescriptionChainRepository } from '@src/features/prescriptions/infrastructure/createPrescriptionChainRepository.js';
import { createRevisitRepository } from '@src/features/prescriptions/infrastructure/createRevisitRepository.js';
import { createDoseSlotRepository } from '@src/features/reminders/infrastructure/createDoseSlotRepository.js';
import { createReminderRecipientRepository } from '@src/features/reminders/infrastructure/createReminderRecipientRepository.js';
import { createSelfProfileRepository } from '@src/features/selfProfile/infrastructure/createSelfProfileRepository.js';
import { createTemperatureRepository } from '@src/features/temperatures/infrastructure/createTemperatureRepository.js';
import { createTimelineRepository } from '@src/features/timeline/infrastructure/createTimelineRepository.js';
import { createVisitSummaryRepository } from '@src/features/visitSummary/infrastructure/createVisitSummaryRepository.js';
import type { Database } from '@src/shared/db/createDatabase.js';

// Repository dữ liệu sức khỏe theo hồ sơ, đều chạy trên PostgreSQL thật qua withFamilyScope.
export const buildProfileTestHealthRepos = (
  database: Database,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
) => ({
  measurements: createMeasurementRepository(database, masterKeys),
  labResults: createLabResultRepository(database, masterKeys),
  documentEntries: createDocumentEntryRepository(database, masterKeys),
  medications: createMedicationRepository(database, masterKeys, undefined, undefined, now),
  adherence: createAdherenceRepository(database, masterKeys),
  asNeededDoses: createAsNeededDoseRepository(database, masterKeys),
  temperatures: createTemperatureRepository(database, masterKeys),
  doseSlots: createDoseSlotRepository(database, masterKeys, now),
  revisits: createRevisitRepository(database, masterKeys),
  prescriptionChain: createPrescriptionChainRepository(database, masterKeys),
  timeline: createTimelineRepository(database, masterKeys),
  selfProfile: createSelfProfileRepository(database, masterKeys),
  painJournal: createPainJournalDependencies(database, masterKeys),
  reminderRecipients: createReminderRecipientRepository(database, masterKeys, now),
  myReminders: createMyReminderRepository(database, masterKeys),
  doseWeek: createDoseWeekRepository(database, masterKeys),
  doseConfirmations: createDoseConfirmationRepository(database, masterKeys),
  myRevisitReminders: createMyRevisitReminderRepository(database, masterKeys),
  myConsent: createMyConsentRepository(database, masterKeys),
  visitSummary: createVisitSummaryRepository(database, masterKeys),
});
