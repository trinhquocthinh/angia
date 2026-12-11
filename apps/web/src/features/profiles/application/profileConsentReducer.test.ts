import { describe, expect, it } from 'vitest';
import { profileConsentReducer, type ProfileConsentState } from './profileConsentReducer';

const baseState: ProfileConsentState = {
  displayName: 'Bé',
  accountId: '',
  draft: { checked: true, basis: 'self', respondentName: 'Bé' },
  respondentManuallyEdited: false,
};

describe('TC-558 — đồng bộ tên đồng ý self và không tái sử dụng cam kết khi đổi đối tượng', () => {
  it('TC-558: đổi tài khoản xóa tick, tư cách, tên người đồng ý và đặt lại cờ sửa tay', () => {
    const edited: ProfileConsentState = { ...baseState, respondentManuallyEdited: true };
    expect(profileConsentReducer(edited, { type: 'account', value: 'other' })).toEqual({
      displayName: 'Bé',
      accountId: 'other',
      draft: { checked: false, basis: '', respondentName: '' },
      respondentManuallyEdited: false,
    });
  });

  it('TC-558: đồng bộ live tên người đồng ý khi basis là self và chưa tự sửa tay', () => {
    const next = profileConsentReducer(baseState, { type: 'name', value: 'Bà Hoa' });
    expect(next.draft.respondentName).toBe('Bà Hoa');
    const next2 = profileConsentReducer(next, { type: 'name', value: 'Bà Trần Hoa' });
    expect(next2.draft.respondentName).toBe('Bà Trần Hoa');
  });

  it('TC-558: tự sửa tên đồng ý (đổi khác, xóa trắng hoặc gõ lại trùng displayName) sẽ dừng đồng bộ live', () => {
    const renamed = profileConsentReducer(baseState, {
      type: 'consent',
      value: { ...baseState.draft, respondentName: 'Tên khác' },
    });
    expect(renamed.respondentManuallyEdited).toBe(true);
    expect(profileConsentReducer(renamed, { type: 'name', value: 'An' }).draft.respondentName).toBe(
      'Tên khác',
    );

    // Xóa trắng ô tên đồng ý vẫn phải dừng đồng bộ, không tự điền lại khi sửa displayName.
    const cleared = profileConsentReducer(baseState, {
      type: 'consent',
      value: { ...baseState.draft, respondentName: '' },
    });
    expect(cleared.respondentManuallyEdited).toBe(true);
    expect(profileConsentReducer(cleared, { type: 'name', value: 'An' }).draft.respondentName).toBe('');

    // Sửa rồi gõ lại đúng displayName vẫn giữ cờ sửa tay để dừng đồng bộ.
    const retypedSame = profileConsentReducer(renamed, {
      type: 'consent',
      value: { ...baseState.draft, respondentName: baseState.displayName },
    });
    expect(retypedSame.respondentManuallyEdited).toBe(true);
    expect(profileConsentReducer(retypedSame, { type: 'name', value: 'An' }).draft.respondentName).toBe('Bé');
  });

  it('TC-558: chọn guardian xóa trắng tên đồng ý và tuyệt đối không tự điền khi đổi displayName', () => {
    const asGuardian = profileConsentReducer(baseState, {
      type: 'consent',
      value: { checked: true, basis: 'guardian', respondentName: 'Bé' },
    });
    expect(asGuardian.draft).toEqual({ checked: true, basis: 'guardian', respondentName: '' });
    expect(asGuardian.respondentManuallyEdited).toBe(false);

    const afterNameChange = profileConsentReducer(asGuardian, { type: 'name', value: 'Bé An' });
    expect(afterNameChange.draft.respondentName).toBe('');

    const typedGuardian = profileConsentReducer(afterNameChange, {
      type: 'consent',
      value: { checked: true, basis: 'guardian', respondentName: 'Mẹ' },
    });
    expect(typedGuardian.draft).toEqual({ checked: true, basis: 'guardian', respondentName: 'Mẹ' });
    expect(typedGuardian.respondentManuallyEdited).toBe(true);
  });

  it('TC-558: chọn lại self từ guardian hoặc rỗng sẽ reset cờ sửa tay và đồng bộ live theo displayName hiện tại', () => {
    const cleared = profileConsentReducer(baseState, {
      type: 'consent',
      value: { ...baseState.draft, respondentName: '' },
    });
    const asGuardian = profileConsentReducer(cleared, {
      type: 'consent',
      value: { checked: true, basis: 'guardian', respondentName: '' },
    });
    const renamed = profileConsentReducer(asGuardian, { type: 'name', value: 'Ông Nội' });
    expect(renamed.draft.respondentName).toBe('');

    const backToSelf = profileConsentReducer(renamed, {
      type: 'consent',
      value: { checked: true, basis: 'self', respondentName: '' },
    });
    expect(backToSelf.respondentManuallyEdited).toBe(false);
    expect(backToSelf.draft.respondentName).toBe('Ông Nội');

    const liveSynced = profileConsentReducer(backToSelf, { type: 'name', value: 'Ông Nội A' });
    expect(liveSynced.draft.respondentName).toBe('Ông Nội A');
  });
});
