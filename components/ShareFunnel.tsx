import { useEffect, useRef } from 'react';
import { shareOpenQuery } from '../shareOpens';
import { logExerciseShareEvent } from '../shareStore';

/** Records that this browser started or finished the shared exercise. An open is recorded separately. */
export function ShareFunnel({
  authReady,
  started,
  finished,
  score,
  signedIn,
}: {
  authReady: boolean;
  started: boolean;
  finished: boolean;
  score: number;
  signedIn: boolean;
}) {
  const startLogged = useRef(false);
  const doneLogged = useRef(false);
  useEffect(() => {
    if (!authReady || !started || startLogged.current || typeof window === 'undefined') return;
    const open = shareOpenQuery(window.location.search);
    if (!open) return;
    startLogged.current = true;
    void logExerciseShareEvent({ ...open, kind: 'start', signedIn, score: null });
  }, [authReady, started, signedIn]);
  useEffect(() => {
    if (!authReady || !finished || doneLogged.current || typeof window === 'undefined') return;
    const open = shareOpenQuery(window.location.search);
    if (!open) return;
    doneLogged.current = true;
    void logExerciseShareEvent({ ...open, kind: 'complete', signedIn, score });
  }, [authReady, finished, signedIn, score]);
  return null;
}
