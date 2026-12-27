import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ADVENTURE_MODES, briefingModesUnlocked } from '../situations/briefing';
import type { Adventure, AdventureMode } from '../situations/adventure';

export function SituationBriefing({
  adventure,
  onClose,
  onChooseMode,
}: {
  adventure: Adventure;
  onClose: () => void;
  onChooseMode: (mode: AdventureMode) => void;
}) {
  const [understood, setUnderstood] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const titleId = useId();
  const checkId = useId();
  const unlocked = briefingModesUnlocked(understood);
  closeRef.current = onClose;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = dialogRef.current;
    node?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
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
  }, []);

  return createPortal(
    <div className="situation-briefing-scrim" onClick={onClose}>
      <div
        ref={dialogRef}
        className="situation-briefing-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="situation-briefing-head">
          <p className="situation-briefing-kicker">Mission briefing</p>
          <button type="button" className="situation-briefing-close" aria-label="Close briefing" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="situation-briefing-body">
          <p className="situation-briefing-meta">{adventure.level} · {adventure.character.name}, {adventure.character.role}</p>
          <h2 id={titleId} className="situation-briefing-title">{adventure.title}</h2>
          <p className="situation-briefing-intro">{adventure.briefing}</p>
          <ul className="situation-briefing-goals">
            {adventure.objectives.map((item) => (
              <li key={item.id}>{item.main ? 'Main goal: ' : ''}{item.text}</li>
            ))}
          </ul>
          <label className={understood ? 'situation-briefing-check is-ticked' : 'situation-briefing-check'} htmlFor={checkId}>
            <input
              id={checkId}
              type="checkbox"
              checked={understood}
              onChange={(event) => setUnderstood(event.target.checked)}
            />
            <span className="situation-briefing-tick" aria-hidden="true">{understood ? '✓' : ''}</span>
            <span>Got it — I understand the mission</span>
          </label>
          {!unlocked && (
            <p className="situation-briefing-lock" role="status">Tick the box above to choose a mode</p>
          )}
          <div className="situation-briefing-modes">
            {ADVENTURE_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="situation-briefing-mode"
                disabled={!unlocked}
                onClick={() => {
                  if (!briefingModesUnlocked(understood)) return;
                  onChooseMode(item.id);
                }}
              >
                <span className="situation-briefing-mode-label">{item.label}</span>
                <span className="situation-briefing-mode-note">{item.note}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
