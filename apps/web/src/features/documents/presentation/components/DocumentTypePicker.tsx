import type { DocumentType } from '../../application/ports';
import { ChoiceChip } from './ChoiceChip';
import type { DocumentIconName } from './DocumentIcon';
import { PickerCard } from './PickerCard';

export const DOCUMENT_TYPES: {
  value: DocumentType;
  label: string;
  icon: DocumentIconName;
  clayIcon: string;
}[] = [
  {
    value: 'prescription',
    label: 'Đơn thuốc',
    icon: 'prescription',
    clayIcon: '/images/documents/doc-prescription.svg',
  },
  {
    value: 'lab_result',
    label: 'Xét nghiệm',
    icon: 'microscope',
    clayIcon: '/images/documents/doc-lab.svg',
  },
  {
    value: 'device_reading',
    label: 'Máy đo cá nhân',
    icon: 'monitor',
    clayIcon: '/images/documents/doc-monitor.svg',
  },
];

// Loại chỉ là gợi ý (declaredType tùy chọn). Mặc định "Tự động nhận diện" từng ảnh — phù hợp lô trộn nhiều loại;
// chọn một loại thì ảnh AI đọc ra loại khác chuyển sang nhập tay (BR-016). Bấm lại chip loại để bỏ chọn.
export function DocumentTypePicker({
  value,
  onChange,
  allowDeviceReading = true,
}: {
  allowDeviceReading?: boolean;
  value: DocumentType | null;
  onChange: (value: DocumentType | null) => void;
}) {
  return (
    <PickerCard iconSrc="/images/documents/doc-file.svg" title="Loại giấy tờ" hint="Tùy chọn gợi ý">
      <ChoiceChip selected={value === null} onClick={() => onChange(null)}>
        <img
          src="/images/documents/doc-auto-scan.svg"
          alt=""
          width={18}
          height={18}
          loading="lazy"
          aria-hidden="true"
          className="shrink-0"
        />
        Tự động nhận diện
      </ChoiceChip>
      {DOCUMENT_TYPES.filter((type) => type.value !== 'device_reading' || allowDeviceReading).map((type) => (
        <ChoiceChip
          key={type.value}
          selected={value === type.value}
          onClick={() => onChange(value === type.value ? null : type.value)}
        >
          <img
            src={type.clayIcon}
            alt=""
            width={18}
            height={18}
            loading="lazy"
            aria-hidden="true"
            className="shrink-0"
          />
          {type.label}
        </ChoiceChip>
      ))}
      <p className="hidden basis-full text-caption text-text-secondary sm:block">
        Chọn nhiều loại giấy tờ trong một lần tải: để hệ thống tự động nhận diện từng ảnh. Chỉ chọn một loại
        khi mọi ảnh cùng loại — ảnh khác loại sẽ chuyển sang nhập tay.
      </p>
    </PickerCard>
  );
}
