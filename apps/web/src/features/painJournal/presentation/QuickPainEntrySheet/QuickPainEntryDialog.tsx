import { useId } from 'react';
import { ModalDialog } from '@src/shared/ui/ModalDialog';
import { describeBodyLocation } from '../BodyMap2D/describeBodyLocation';
import { BodyRegionIcon } from '../BodyRegionIcon';
import { FirstPainEntryFields } from '../NewPainIssueSheet/FirstPainEntryFields';
import { QuickPainEntryFooter } from './QuickPainEntryFooter';
import { useQuickPainEntrySheet } from './useQuickPainEntrySheet';
import type { QuickPainEntryProps } from './quickPainEntryTypes';

export function QuickPainEntryDialog(props: QuickPainEntryProps) {
  const id = useId();
  const state = useQuickPainEntrySheet(props);
  return (
    <ModalDialog labelledBy={id} onCancel={props.onClose} pending={state.pending} width="lg">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/35 px-5 py-4">
        <h2
          id={id}
          className="auth-heading flex min-w-0 items-center gap-2.5 text-heading-2 font-semibold text-accent"
        >
          <BodyRegionIcon region={props.issue.region} side={props.issue.side} size={30} />
          <span className="truncate">Ghi mức · {describeBodyLocation(props.issue)}</span>
        </h2>
        <button
          type="button"
          disabled={state.pending}
          onClick={props.onClose}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-2xl border border-border/45 bg-bg px-4 text-caption font-semibold text-text-secondary transition-colors hover:bg-accent-soft hover:text-accent disabled:opacity-50"
        >
          Đóng
        </button>
      </header>
      <form
        className="flex min-h-0 flex-auto flex-col overflow-hidden"
        onSubmit={(event) => {
          event.preventDefault();
          void state.submit(state.needsReopen);
        }}
      >
        <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain p-5">
          <fieldset disabled={state.pending} aria-busy={state.pending} className="min-w-0">
            {props.message && (
              <p role="status" className="mb-3">
                {props.message}
              </p>
            )}
            <FirstPainEntryFields values={state.values} onChange={state.change} />
            {state.error && (
              <p role="alert" className="mt-3">
                {state.error}
              </p>
            )}
          </fieldset>
        </div>
        <QuickPainEntryFooter state={state} />
      </form>
    </ModalDialog>
  );
}
