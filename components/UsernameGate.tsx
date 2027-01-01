import { useEffect, useState } from 'react';
import { firstContactCopy } from '../firstContactCopy';
import { currentUiLocale, type UiLocale } from '../locale';
import { claimUsername, usernameAvailability } from '../usernameClaim';
import { saveSignupUiLocale } from '../uiLocaleSave';
import { usernameToken } from '../profileHandle';
import { OnboardingBrand } from './OnboardingBrand';

function usernameFormatError(input: string, locale: UiLocale): string | null {
  const copy = firstContactCopy(locale).username;
  if (!input.trim()) return copy.empty;
  if (!usernameToken(input)) return copy.format;
  return null;
}

function usernameClaimError(message: string, locale: UiLocale): string {
  const copy = firstContactCopy(locale).username;
  if (message === 'That username is taken.') return copy.taken;
  if (message === 'Use 3 to 24 letters, numbers, or underscores.') return copy.format;
  if (message === 'Choose a username.') return copy.empty;
  if (message === 'Sign in to choose a username.') return copy.signIn;
  if (message === 'Usernames save after the database update.') return copy.afterDb;
  if (message === 'Could not save that username. Try again.') return copy.saveFailed;
  return message;
}

/** Required step after the first sign-in, before the rest of the app. */
export function UsernameGate({ onSaved, locale }: { onSaved: (handle: string) => void; locale?: UiLocale }) {
  const uiLocale = locale ?? currentUiLocale();
  const copy = firstContactCopy(uiLocale).username;
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'format' | 'unknown'>('idle');
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = uiLocale;
    return () => {
      document.documentElement.lang = previous || 'en';
    };
  }, [uiLocale]);

  useEffect(() => {
    const format = usernameFormatError(draft, uiLocale);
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
  }, [draft, uiLocale]);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const result = await claimUsername(draft);
    setBusy(false);
    if (!result.ok) {
      setNote(usernameClaimError(result.message, uiLocale));
      if (result.message === 'That username is taken.') setStatus('taken');
      return;
    }
    void saveSignupUiLocale(uiLocale);
    onSaved(result.handle);
  };

  const statusText = status === 'checking'
    ? copy.checking
    : status === 'available'
      ? copy.available
      : status === 'taken'
        ? copy.taken
        : status === 'format'
          ? (usernameFormatError(draft, uiLocale) ?? '')
          : status === 'unknown' && draft.trim()
            ? copy.confirmLater
            : '';

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center bg-slate-100 px-4 py-8 text-slate-900 dark:bg-slate-900 dark:text-slate-50">
      <OnboardingBrand />
      <h1 className="text-2xl font-bold">{copy.title}</h1>
      <p className="mt-3 text-base">{copy.lead}</p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <label className="text-base font-bold" htmlFor="signup-username">{copy.label}</label>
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
          {busy ? copy.saving : copy.save}
        </button>
        {note && <p className="text-base" role="alert">{note}</p>}
      </form>
    </main>
  );
}
