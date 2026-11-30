import type { DocumentType } from '../../application/ports';
import { ChoiceChip } from './ChoiceChip';
import { DOCUMENT_TYPES } from './DocumentTypePicker';
import { PickerCard } from './PickerCard';

// Nhập tay (SPEC-011): người nhập bắt buộc chọn loại dữ liệu; khác bộ chọn lúc tải ảnh, không bỏ chọn được.
export function RecordTypePicker({
  value,
  onChange,
  allowReading = true,
}: {
  allowReading?: boolean;
  value: DocumentType | null;
  onChange: (value: DocumentType) => void;
}) {
  return (
    <PickerCard iconSrc="/images/documents/doc-file.svg" title="Loại dữ liệu" hint="Bắt buộc" required>
      {DOCUMENT_TYPES.filter((type) => type.value !== 'device_reading' || allowReading).map((type) => (
        <ChoiceChip key={type.value} selected={value === type.value} onClick={() => onChange(type.value)}>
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
    </PickerCard>
  );
}
