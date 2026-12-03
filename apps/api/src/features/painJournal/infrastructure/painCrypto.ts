import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type { BodyLocation } from '@angia/contracts';
import {
  openNullableText,
  openNumeric,
  openText,
  sealNullableText,
  sealNumeric,
  sealText,
} from '@src/shared/crypto/clinicalCryptoHelpers.js';

const painLocationHmac = (crypto: FamilyEnvelopeCrypto, location: { region: string; side: string }) =>
  crypto.blindIndex('pain_issues', 'location_hmac', `${location.region}:${location.side}`);

export const painLocationHmacAll = (
  crypto: FamilyEnvelopeCrypto,
  location: { region: string; side: string },
) => crypto.blindIndexAllVersions('pain_issues', 'location_hmac', `${location.region}:${location.side}`);

export function sealPainIssueFields(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  rowId: string,
  value: { region: string; side: string; title: string | null },
) {
  return {
    region: sealText(crypto, familyId, profileId, 'pain_issues', rowId, 'region', value.region),
    side: sealText(crypto, familyId, profileId, 'pain_issues', rowId, 'side', value.side),
    title: sealNullableText(crypto, familyId, profileId, 'pain_issues', rowId, 'title', value.title),
    locationHmac: painLocationHmac(crypto, value),
  };
}

export function openPainIssueFields(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  rowId: string,
  row: { region: string; side: string; title: string | null },
) {
  return {
    region: openText(crypto, familyId, profileId, 'pain_issues', rowId, 'region', row.region),
    side: openText(
      crypto,
      familyId,
      profileId,
      'pain_issues',
      rowId,
      'side',
      row.side,
    ) as BodyLocation['side'],
    title: openNullableText(crypto, familyId, profileId, 'pain_issues', rowId, 'title', row.title),
  };
}

export function sealPainEntryFields(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  rowId: string,
  value: { level: number; note: string | null },
) {
  return {
    level: sealNumeric(crypto, familyId, profileId, 'pain_entries', rowId, 'level', value.level),
    note: sealNullableText(crypto, familyId, profileId, 'pain_entries', rowId, 'note', value.note),
  };
}

export function openPainEntryFields(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  rowId: string,
  row: { level: string; note: string | null },
) {
  return {
    level: openNumeric(crypto, familyId, profileId, 'pain_entries', rowId, 'level', row.level),
    note: openNullableText(crypto, familyId, profileId, 'pain_entries', rowId, 'note', row.note),
  };
}

export function sealExerciseNoteFields(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  rowId: string,
  value: { name: string; prescriber: string | null; note: string | null },
) {
  return {
    name: sealText(crypto, familyId, profileId, 'exercise_notes', rowId, 'name', value.name),
    prescriber: sealNullableText(
      crypto,
      familyId,
      profileId,
      'exercise_notes',
      rowId,
      'prescriber',
      value.prescriber,
    ),
    note: sealNullableText(crypto, familyId, profileId, 'exercise_notes', rowId, 'note', value.note),
  };
}

export function openExerciseNoteFields(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  rowId: string,
  row: { name: string; prescriber: string | null; note: string | null },
) {
  return {
    name: openText(crypto, familyId, profileId, 'exercise_notes', rowId, 'name', row.name),
    prescriber: openNullableText(
      crypto,
      familyId,
      profileId,
      'exercise_notes',
      rowId,
      'prescriber',
      row.prescriber,
    ),
    note: openNullableText(crypto, familyId, profileId, 'exercise_notes', rowId, 'note', row.note),
  };
}
