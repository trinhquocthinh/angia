import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import type { buildDemoTimeline } from './buildDemoTimeline.js';
import type { createDemoWriter } from './createDemoWriter.js';
import type { SeedFakeImageUpload } from './withSeedFakeImages.js';

export interface SeedDemoContext {
  tx: FamilyScopedTx;
  envelope: FamilyEnvelopeCrypto;
  writer: ReturnType<typeof createDemoWriter>;
  familyId: string;
  profileId: string;
  ownerAccountId: string;
  actor: { id: string; displayName: string };
  mainAccountIds: string[];
  today: string;
  now: Date;
  timeline: ReturnType<typeof buildDemoTimeline>;
  upload: SeedFakeImageUpload;
}
