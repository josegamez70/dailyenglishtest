import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type AnswerFeedbackProps = {
  resetKey: string | number;
  correct: boolean;
  verdict: string;
  children?: ReactNode;
  actionLabel: string;
  onAction: () => void;
  actionDisabled?: boolean;
  actionBusy?: boolean;
};

/** Centered result for one checked question, with a bar if the student closes it. */
export function AnswerFeedback({
  resetKey,
  correct,
  verdict,
  children,
  actionLabel,
  onAction,
  actionDisabled = false,
  actionBusy = false,
}: AnswerFeedbackProps) {
  const [open, setOpen] = useState(true);
  const dialogRef = useRef<HTMLDivElement>(null);
  const reopenRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(true);
  const titleId = useId();
  const label = actionBusy ? 'Saving...' : actionLabel;

  useEffect(() => {
    setOpen(true);
  }, [resetKey]);

  useEffect(() => {
    if (wasOpen.current && !open) reopenRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = dialogRef.current;
    node?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !node) return;
      const focusable = [...node.querySelectorAll<HTMLElement>('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')]
        .filter((element) => !element.hasAttribute('disabled'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const action = (
    <button
      type="button"
      onClick={onAction}
      disabled={actionDisabled || actionBusy}
      aria-busy={actionBusy}
      className="answer-feedback-next"
    >
      {label}
    </button>
  );

  const modal = open ? createPortal(
    <div className="answer-feedback-scrim" onClick={() => setOpen(false)}>
      <div
        ref={dialogRef}
        className="answer-feedback-card retro-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-correct={correct ? 'true' : 'false'}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="answer-feedback-title retro-titlebar">
          <p className="answer-feedback-heading">Feedback</p>
          <button type="button" className="answer-feedback-close" aria-label="Close feedback" onClick={() => setOpen(false)}>
            ×
          </button>
        </header>
        <div className="answer-feedback-body">
          <p id={titleId} className="answer-feedback-verdict" data-correct={correct ? 'true' : 'false'}>{verdict}</p>
          {children}
        </div>
        <footer className="answer-feedback-actions">{action}</footer>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <>
      {modal}
      {!open && <div className="answer-feedback-spacer" aria-hidden="true" />}
      {!open && (
        <div className="answer-feedback-bar" role="status">
          <p className="answer-feedback-verdict" data-correct={correct ? 'true' : 'false'}>{verdict}</p>
          <button ref={reopenRef} type="button" className="answer-feedback-reopen" onClick={() => setOpen(true)}>
            Ver explicación
          </button>
          {action}
        </div>
      )}
    </>
  );
}
