import { useId } from 'react';
import type { ConsentDraft, ConsentMode } from '../../application/readConsentDraft';
import { ConsentIdentityFields } from './ConsentIdentityFields';

type Props = {
  mode: ConsentMode;
  draft: ConsentDraft;
  profileName: string;
  onChange: (value: ConsentDraft) => void;
};

export function ConsentFields({ mode, draft, profileName, onChange }: Props) {
  const id = useId();
  if (mode === 'invitation') return null;
  return (
    <section
      className="rounded-[18px] border-[1.5px] border-border/45 bg-accent-soft p-4"
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className="sr-only">
        Đồng ý lưu dữ liệu sức khỏe
      </h2>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body font-bold text-accent">
        <input
          type="checkbox"
          checked={draft.checked}
          onChange={(event) => onChange({ ...draft, checked: event.target.checked })}
          aria-describedby={`${id}-notice`}
          className="h-6 w-6 shrink-0 rounded-md accent-accent"
        />
        {mode === 'self' ? 'Tôi đồng ý' : 'Tôi đã hỏi và được đồng ý'}
      </label>
      <p id={`${id}-notice`} className="mt-1 pl-9 text-caption leading-relaxed text-text-secondary">
        {mode === 'self'
          ? 'Tôi đồng ý cho AN GEN lưu thông tin sức khỏe của tôi.'
          : 'Tôi đã hỏi ý kiến và được chính người này (hoặc người giám hộ hợp pháp) đồng ý cho AN GEN lưu thông tin sức khỏe của họ trong sổ gia đình. Tôi chịu trách nhiệm về xác nhận này.'}
      </p>
      {mode === 'attestation' && (
        <ConsentIdentityFields id={id} draft={draft} profileName={profileName} onChange={onChange} />
      )}
    </section>
  );
}
