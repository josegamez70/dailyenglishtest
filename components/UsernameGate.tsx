import { useEffect, useState } from 'react';
import { claimUsername, usernameAvailability } from '../usernameClaim';
import { usernameToken } from '../profileHandle';
import { OnboardingBrand } from './OnboardingBrand';

function usernameFormatErrorEs(input: string): string | null {
  if (!input.trim()) return 'Elige un nombre de usuario.';
  if (!usernameToken(input)) return 'Usa de 3 a 24 letras, números o guiones bajos.';
  return null;
}

function usernameClaimErrorEs(message: string): string {
  if (message === 'That username is taken.') return 'Ese nombre de usuario ya está ocupado.';
  if (message === 'Use 3 to 24 letters, numbers, or underscores.') return 'Usa de 3 a 24 letras, números o guiones bajos.';
  if (message === 'Choose a username.') return 'Elige un nombre de usuario.';
  if (message === 'Sign in to choose a username.') return 'Entra para elegir un nombre de usuario.';
  if (message === 'Usernames save after the database update.') return 'Los nombres de usuario se guardan después de la actualización de la base de datos.';
  if (message === 'Could not save that username. Try again.') return 'No se pudo guardar ese nombre de usuario. Inténtalo de nuevo.';
  return message;
}

/** Required step after the first sign-in, before the rest of the app. */
export function UsernameGate({ onSaved }: { onSaved: (handle: string) => void }) {
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'format' | 'unknown'>('idle');
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = 'es';
    return () => {
      document.documentElement.lang = previous || 'en';
    };
  }, []);

  useEffect(() => {
    const format = usernameFormatErrorEs(draft);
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
      setNote(usernameClaimErrorEs(result.message));
      if (result.message === 'That username is taken.') setStatus('taken');
      return;
    }
    onSaved(result.handle);
  };

  const statusText = status === 'checking'
    ? 'Comprobando...'
    : status === 'available'
      ? 'Ese nombre de usuario está disponible.'
      : status === 'taken'
        ? 'Ese nombre de usuario ya está ocupado.'
        : status === 'format'
          ? (usernameFormatErrorEs(draft) ?? '')
          : status === 'unknown' && draft.trim()
            ? 'Lo confirmaremos al guardar.'
            : '';

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center bg-slate-100 px-4 py-8 text-slate-900 dark:bg-slate-900 dark:text-slate-50">
      <OnboardingBrand />
      <h1 className="text-2xl font-bold">Elige tu nombre de usuario</h1>
      <p className="mt-3 text-base">Este es el único nombre que ven otros alumnos. Usa de 3 a 24 letras, números o guiones bajos.</p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <label className="text-base font-bold" htmlFor="signup-username">Nombre de usuario</label>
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
          {busy ? 'Guardando...' : 'Guardar nombre de usuario'}
        </button>
        {note && <p className="text-base" role="alert">{note}</p>}
      </form>
    </main>
  );
}
