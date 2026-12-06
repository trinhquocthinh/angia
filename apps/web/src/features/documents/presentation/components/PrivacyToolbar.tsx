import type { PrivacyEditorAction, PrivacyEditorState } from '../../application/privacyEditorState';
import { PrivacyModeControls } from './PrivacyModeControls';
import { PrivacyHistoryControls } from './PrivacyHistoryControls';

type Props = {
  disabled: boolean;
  /** Khoá xoay/hoàn tác/đặt lại khi đang chờ gợi ý: toạ độ gợi ý gắn với chiều xoay lúc gửi (SPEC-083). */
  historyLocked: boolean;
  mode: 'crop' | 'mask';
  state: PrivacyEditorState;
  setMode: (mode: 'crop' | 'mask') => void;
  dispatch: (action: PrivacyEditorAction) => void;
};

export function PrivacyToolbar({ disabled, historyLocked, mode, state, setMode, dispatch }: Props) {
  return (
    <div aria-label="Công cụ cắt và che" className="privacy-tool-dock">
      <PrivacyModeControls disabled={disabled} mode={mode} setMode={setMode} />
      <PrivacyHistoryControls
        disabled={disabled || historyLocked}
        canUndo={Boolean(state.history.length)}
        dispatch={dispatch}
      />
    </div>
  );
}
