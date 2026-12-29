import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { elapsedWholeSeconds } from '../lessonUtils';
import { loadingMascotId } from '../mascot';
import { Mascot } from './Mascot';

interface LoaderProps {
  startedAt: number;
  estimateSeconds: number;
  note?: string | null;
  onCancel: () => void;
  practiceType?: 'reading' | 'listening' | string | null;
  format?: 'text' | 'dialogue' | string | null;
}

function progressPercent(elapsedSeconds: number, estimateSeconds: number): number {
  const estimate = Math.max(estimateSeconds, 1);
  if (elapsedSeconds <= estimate) return Math.round((elapsedSeconds / estimate) * 85);
  return Math.min(96, 85 + Math.round((elapsedSeconds - estimate) * 2));
}

function phaseMessage(elapsedSeconds: number, estimateSeconds: number, note?: string | null): string {
  if (note) return note;
  const ratio = elapsedSeconds / Math.max(estimateSeconds, 1);
  if (ratio < 0.35) return 'Writing your story...';
  if (ratio < 0.75) return 'Writing the questions...';
  return 'Almost ready...';
}

const Loader: React.FC<LoaderProps> = ({ startedAt, estimateSeconds, note, onCancel, practiceType = null, format = null }) => {
  const startedAtRef = useRef(startedAt);
  startedAtRef.current = startedAt;
  const [elapsedSeconds, setElapsedSeconds] = useState(() => elapsedWholeSeconds(startedAt, Date.now()));

  useEffect(() => {
    const tick = () => setElapsedSeconds(elapsedWholeSeconds(startedAtRef.current, Date.now()));
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const low = Math.max(8, estimateSeconds - 5);
  const high = estimateSeconds + 5;
  const percent = progressPercent(elapsedSeconds, estimateSeconds);

  const overlay = (
    <div
      className="lesson-loader"
      role="alertdialog"
      aria-busy="true"
      aria-label="Creating your lesson"
    >
      <Mascot id={loadingMascotId(practiceType, format)} size="md" loading="eager" float />
      <div className="w-16 h-16 border-4 border-blue-300 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-white text-xl font-semibold mt-5 text-center">{phaseMessage(elapsedSeconds, estimateSeconds, note)}</p>
      <p className="text-slate-100 text-base mt-2 text-center">
        This usually takes about {low}–{high} seconds.
      </p>
      <p className="text-slate-100 text-base mt-1">Time so far: {elapsedSeconds}s</p>
      <div
        className="mt-4 w-full max-w-sm h-3 rounded-full bg-slate-700 overflow-hidden"
        role="progressbar"
        aria-label="Lesson progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="h-full bg-blue-400 transition-all" style={{ width: `${percent}%` }}></div>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="mt-6 bg-white text-slate-900 font-bold text-lg px-6 py-3 rounded-lg hover:bg-slate-100"
      >
        Cancel
      </button>
      <p className="text-slate-100 text-base mt-2 text-center">Cancel and return to the setup screen.</p>
    </div>
  );
  if (typeof document === 'undefined') return overlay;
  return createPortal(overlay, document.body);
};

export default Loader;
