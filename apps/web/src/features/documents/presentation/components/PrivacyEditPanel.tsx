import { useState, type ReactNode } from 'react';
import type { PrivacyEditorAction, PrivacyEditorState } from '../../application/privacyEditorState';
import { PrivacyCanvas } from './PrivacyCanvas';
import { PrivacyEditActions } from './PrivacyEditActions';
import { PrivacyStudioHeading } from './PrivacyStudioHeading';
import { PrivacyToolbar } from './PrivacyToolbar';
import './privacy-editor.css';

type Props = {
  state: PrivacyEditorState;
  dispatch: (action: PrivacyEditorAction) => void;
  src: string;
  onImageError: () => void;
  onNext: () => void;
  onCancel: () => void;
  /** Nút "Gợi ý vùng che" (SPEC-083); vắng khi tính năng tắt. */
  suggestion?: ReactNode;
  /** Nút "Nắn giấy" / "Dùng lại ảnh gốc" (SPEC-084). */
  tools?: ReactNode;
  historyLocked?: boolean;
};

export function PrivacyEditPanel(props: Props) {
  const { state, dispatch, src, onImageError, onNext, onCancel, suggestion, historyLocked = false } = props;
  const [mode, setMode] = useState<'crop' | 'mask'>('mask');
  const [preview, setPreview] = useState(false);
  return (
    <section className="doc-bento-card flex min-w-0 flex-col gap-4 p-4 lg:p-6">
      <PrivacyStudioHeading />
      {/* Desktop: ảnh bên trái, công cụ và nút bên phải trên cùng một hàng để không dư khoảng tối quanh ảnh. */}
      <div className="flex min-w-0 flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
        <PrivacyCanvas
          key={src}
          src={src}
          edits={state.edits}
          mode={mode}
          disabled={mode === 'mask' && state.edits.masks.length >= 32}
          onPreview={(loaded) => {
            setPreview(loaded);
            if (!loaded) onImageError();
          }}
          onBegin={() => undefined}
          onRectangle={(rectangle) => dispatch({ type: mode, rectangle })}
        />
        <div className="flex min-w-0 flex-col gap-4">
          <PrivacyToolbar
            disabled={!preview}
            historyLocked={historyLocked}
            mode={mode}
            state={state}
            setMode={setMode}
            dispatch={dispatch}
          />
          {preview && props.tools}
          {preview && suggestion}
          <PrivacyEditActions preview={preview} onNext={onNext} onCancel={onCancel} />
        </div>
      </div>
    </section>
  );
}
