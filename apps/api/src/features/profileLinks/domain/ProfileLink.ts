export type ProfileLinkRole = 'member' | 'main';
export interface ProfileLinkClaims {
  familyId: string;
  profileId: string;
  invitationId: string;
  role: ProfileLinkRole;
}
export type LinkDecision = 'accepted' | 'declined';
export interface ProfileLinkInvitation {
  id: string;
  familyId: string;
  profileId: string;
  tokenHash: string;
  invitedByAccountId: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  acceptedAt: Date | null;
}
export interface LinkAccount {
  id: string;
  displayName: string;
  healthProfileId: string | null;
  familyId: string | null;
}
export interface LinkProfile {
  id: string;
  displayName: string;
  consentStatus: 'pending' | 'invited' | 'declined' | 'confirmed' | 'withdrawn';
  consentWithdrawnAt: Date | null;
}
// SPEC-050, ngoại lệ hẹp BR-003: quản trị chỉ thấy id và tên, không năm sinh/đồng thuận/sức khỏe.
export interface AdminProfileLink {
  id: string;
  displayName: string;
  linkedAccount: { id: string; displayName: string } | null;
}
export type ConsentPatch =
  | {
      consentStatus: 'confirmed';
      consentSource: 'self';
      consentBasis: 'self';
      consentRespondentName: string;
      consentConfirmedBy: string;
      consentConfirmedAt: Date;
    }
  | { consentStatus: 'withdrawn'; consentWithdrawnAt: Date; consentWithdrawnBy: string }
  | { consentStatus: 'declined' };
type ProfileLinkError =
  'ERR_NOT_FOUND' | 'ERR_PROFILE_ALREADY_LINKED' | 'ERR_VALIDATION' | 'ERR_DELETION_PENDING';
export type ProfileLinkOutcome<T, Code extends ProfileLinkError = ProfileLinkError> =
  { ok: true; value: T } | { ok: false; code: Code };
