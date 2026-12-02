import { useEffect, useState } from 'react';
import { joinAcademy, lookupAcademyName } from '../academy';
import { joinResultMessage } from '../academyStats';
import { BackButton } from './BackButton';

export function JoinAcademyPage({
  code,
  onJoined,
  onNotNow,
  onInvalidCode,
}: {
  code: string;
  onJoined?: () => void;
  onNotNow: () => void;
  onInvalidCode?: () => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const join = async () => {
    if (busy || !code) return;
    setBusy(true);
    setNote(null);
    const result = await joinAcademy(code);
    setBusy(false);
    if (result === 'ok') {
      onJoined?.();
      return;
    }
    setNote(joinResultMessage(result));
  };

  useEffect(() => {
    let ignore = false;
    lookupAcademyName(code).then((result) => {
      if (ignore) return;
      setName(result.name);
      setMissing(result.missing);
      setReady(true);
      if (!result.missing && !result.name) onInvalidCode?.();
    }).catch(() => {
      if (!ignore) setReady(true);
    });
    return () => { ignore = true; };
  }, [code]);

  return (
    <div className="mx-auto w-full max-w-xl">
      <BackButton onClick={onNotNow} />
      <h1 className="text-2xl font-bold">Join an academy</h1>
      {!ready && <p className="mt-3 text-base">Loading...</p>}
      {ready && missing && <p className="mt-3 text-base">Academy joining will work after the database update.</p>}
      {ready && !missing && !name && (
        <>
          <p className="mt-3 text-base">That code does not match an academy.</p>
          <a href="/academy-sign-in" className="mt-4 inline-flex min-h-11 items-center text-base font-bold underline">Are you an academy owner? Open your academy</a>
        </>
      )}
      {ready && name && (
        <>
          <p className="mt-3 text-lg">Your account stays an individual learner. Progress, results, vocabulary, and badges stay on this account.</p>
          <p className="mt-2 text-base">{name} keeps its teacher panel. Academy owners sign in from the academy entrance.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => { void join(); }} className="rounded-lg bg-blue-700 px-4 py-3 text-base font-bold text-white hover:bg-blue-800 disabled:opacity-60">
              {busy ? 'Joining...' : 'Join this academy'}
            </button>
            <button type="button" onClick={onNotNow} className="rounded-lg border-2 border-slate-900 px-4 py-3 text-base font-bold text-slate-900 dark:border-slate-100 dark:text-slate-50">
              Not now
            </button>
          </div>
          {note && <p className="mt-3 text-base" role="alert">{note}</p>}
        </>
      )}
    </div>
  );
}

export function AcademyContact() {
  return (
    <p className="text-center text-sm text-slate-700 dark:text-slate-300">
      Are you an academy? Contact us at <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a>
    </p>
  );
}
