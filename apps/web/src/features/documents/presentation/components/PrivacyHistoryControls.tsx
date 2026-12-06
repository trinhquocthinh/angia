import { PrivacyToolIcon } from './PrivacyToolIcon';
import type { PrivacyEditorAction } from '../../application/privacyEditorState';

type Props = {
  disabled: boolean;
  canUndo: boolean;
  dispatch: (action: PrivacyEditorAction) => void;
};

export function PrivacyHistoryControls({ disabled, canUndo, dispatch }: Props) {
  return (
    <div className="privacy-tool-group">
      <button
        type="button"
        disabled={disabled}
        className="privacy-tool-btn"
        onClick={() => dispatch({ type: 'rotate' })}
      >
        <PrivacyToolIcon name="rotate" />
        Xoay 90°
      </button>
      <button
        type="button"
        disabled={disabled || !canUndo}
        className="privacy-tool-btn"
        onClick={() => dispatch({ type: 'undo' })}
      >
        <PrivacyToolIcon name="undo" />
        Hoàn tác
      </button>
    </div>
  );
}
