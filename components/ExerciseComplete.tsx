import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { playResultSounds, prefersReducedMotion } from '../effects';
import { RetroWindow } from './RetroWindow';
import { ShareMenu, type ShareLink } from './ShareMenu';
import { resultEncouragement, resultMascotId } from '../mascot';
import { Mascot } from './Mascot';

function ScoreSegments({ score, total }: { score: number; total: number }) {
  const count = Math.max(0, total);
  const goal = Math.max(0, Math.min(score, count));
  const reduce = prefersReducedMotion();
  const [shown, setShown] = useState(reduce ? goal : 0);

  useEffect(() => {
    if (reduce || goal === 0) {
      setShown(goal);
      return undefined;
    }
    setShown(0);
    let next = 0;
    const id = window.setInterval(() => {
      next += 1;
      setShown(Math.min(next, goal));
      if (next >= goal) window.clearInterval(id);
    }, 70);
    const done = window.setTimeout(() => setShown(goal), goal * 70 + 80);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(done);
    };
  }, [goal, reduce]);

  if (count === 0) return null;
  return (
    <div className="phase2-segments" role="img" aria-label={`${score} of ${total}`}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={index < shown ? 'phase2-seg on' : 'phase2-seg'} />
      ))}
    </div>
  );
}

export function ExerciseComplete({
  score,
  total,
  marks = null,
  onReview,
  onNew,
  share = null,
}: {
  score: number;
  total: number;
  /** When set, each answer gets a short tone before the finish tone. Null plays only the finish tone. */
  marks?: boolean[] | null;
  onReview: () => void;
  onNew: () => void;
  /** When set, Share asks for a unique @ first, then offers the link. */
  share?: {
    handle: string;
    onHandle: (handle: string) => void;
    linkFor: (handle: string) => ShareLink | null;
    /** Stores listening audio before the link is offered. */
    prepare?: () => Promise<void>;
  } | null;
}) {
  /* Light and dark use the same finish tone as Retro 95. */
  useEffect(() => playResultSounds(marks, true), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onReview();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onReview]);

  const dialog = (
    <div className="phase2-dialog" data-open="true" role="dialog" aria-modal="true" aria-labelledby="exercise-complete-title">
      <div className="phase2-dialog-card">
        <RetroWindow title="Exercise complete!">
          <h2 id="exercise-complete-title" className="phase2-heading">Exercise complete!</h2>
          <div className="mt-2 flex justify-center">
            <Mascot id={resultMascotId(score, total)} size="md" />
          </div>
          <p className="phase2-score">{score} / {total}</p>
          <p className="mascot-encourage">{resultEncouragement(score, total)}</p>
          <ScoreSegments score={score} total={total} />
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onClick={onReview} className="rounded-lg bg-blue-700 px-4 py-3 text-lg font-bold text-white hover:bg-blue-800">
              Review answers
            </button>
            <button type="button" onClick={onNew} className="rounded-lg border-2 border-slate-900 bg-white px-4 py-3 text-lg font-bold text-slate-900 hover:bg-slate-100 dark:border-slate-100 dark:bg-slate-900 dark:text-slate-50">
              New exercise
            </button>
            {share && <ShareMenu handle={share.handle} onHandle={share.onHandle} linkFor={share.linkFor} prepare={share.prepare} />}
          </div>
        </RetroWindow>
      </div>
    </div>
  );
  if (typeof document === 'undefined') return dialog;
  return createPortal(dialog, document.body);
}
