import { useEffect, useState } from 'react';
import { claimUsername, usernameAvailability } from '../usernameClaim';
import { usernameFormatError } from '../profileHandle';

/** Required step after the first sign-in, before the rest of the app. */
export function UsernameGate({ onSaved }: { onSaved: (handle: string) => void }) {
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'format' | 'unknown'>('idle');
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const format = usernameFormatError(draft);
    if (!draft.trim()) {
      setStatus('idle');
      return undefined;
    }
    if (format) {
      setStatus('format');
      return undefined;
    }
    setStatus('checking');
    let ignore = false;
    const timer = window.setTimeout(() => {
      void usernameAvailability(draft).then((next) => {
        if (!ignore) setStatus(next === 'format' ? 'format' : next);
      });
    }, 400);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [draft]);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const result = await claimUsername(draft);
    setBusy(false);
    if (!result.ok) {
      setNote(result.message);
      if (result.message === 'That username is taken.') setStatus('taken');
      return;
    }
    onSaved(result.handle);
  };

  const statusText = status === 'checking'
    ? 'Checking...'
    : status === 'available'
      ? 'That username is available.'
      : status === 'taken'
        ? 'That username is taken.'
        : status === 'format'
          ? (usernameFormatError(draft) ?? '')
          : status === 'unknown' && draft.trim()
            ? 'We will confirm it when you save.'
            : '';

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
      <h1 className="text-2xl font-bold">Choose your username</h1>
      <p className="mt-3 text-base">This is the only name other learners see. Use 3 to 24 letters, numbers, or underscores.</p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <label className="text-base font-bold" htmlFor="signup-username">Username</label>
        <input
          id="signup-username"
          value={draft}
          maxLength={24}
          autoComplete="off"
          placeholder="JmgamezBest"
          onChange={(event) => setDraft(event.target.value.replace(/^@+/, '').slice(0, 24))}
          className="w-full rounded-lg border-2 border-slate-900 px-3 py-3 text-lg text-slate-900"
        />
        {statusText && <p className="text-base" role="status">{statusText}</p>}
        <button
          type="submit"
          disabled={busy || status === 'format' || status === 'taken' || status === 'checking' || !draft.trim()}
          className="rounded-lg bg-blue-700 px-4 py-3 text-lg font-bold text-white disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Save username'}
        </button>
        {note && <p className="text-base" role="alert">{note}</p>}
      </form>
    </main>
  );
}
