import { PrivacyToolIcon } from './PrivacyToolIcon';

type Props = {
  disabled: boolean;
  mode: 'crop' | 'mask';
  setMode: (mode: 'crop' | 'mask') => void;
};

export function PrivacyModeControls({ disabled, mode, setMode }: Props) {
  return (
    <div className="privacy-tool-group">
      <button
        type="button"
        aria-label="Cắt ảnh"
        disabled={disabled}
        aria-pressed={mode === 'crop'}
        className="privacy-tool-btn"
        onClick={() => setMode('crop')}
      >
        <PrivacyToolIcon name="crop" />
        Cắt ảnh
      </button>
      <button
        type="button"
        aria-label="Che thông tin"
        disabled={disabled}
        aria-pressed={mode === 'mask'}
        className="privacy-tool-btn"
        onClick={() => setMode('mask')}
      >
        <PrivacyToolIcon name="mask" />
        Che thông tin
      </button>
    </div>
  );
}
