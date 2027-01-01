import { useEffect, useState } from 'react';
import { completeFirstLevel, type FirstLevel } from '../firstLevel';
import { firstContactCopy } from '../firstContactCopy';
import { currentUiLocale, type UiLocale } from '../locale';
import { OnboardingBrand } from './OnboardingBrand';

function levelSaveError(message: string, locale: UiLocale): string {
  const copy = firstContactCopy(locale).level;
  if (message === 'Choose B1, B2, or C1.') return copy.choose;
  if (message === 'Sign in to choose a level.') return copy.signIn;
  if (message === 'Could not save that level. Try again.') return copy.saveFailed;
  return message;
}

/** Required step after the first username, before the rest of the app. */
export function LevelGate({ onSaved, locale }: { onSaved: (level: FirstLevel) => void; locale?: UiLocale }) {
  const uiLocale = locale ?? currentUiLocale();
  const copy = firstContactCopy(uiLocale).level;
  const [level, setLevel] = useState<FirstLevel | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const levels: { value: FirstLevel; label: string; hint: string }[] = [
    { value: 'B1', label: 'B1', hint: copy.hints.B1 },
    { value: 'B2', label: 'B2', hint: copy.hints.B2 },
    { value: 'C1', label: 'C1', hint: copy.hints.C1 },
  ];

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = uiLocale;
    return () => {
      document.documentElement.lang = previous || 'en';
    };
  }, [uiLocale]);

  const save = async () => {
    if (busy || !level) return;
    setBusy(true);
    setNote(null);
    const result = await completeFirstLevel(level);
    setBusy(false);
    if (!result.ok) {
      setNote(levelSaveError(result.message, uiLocale));
      return;
    }
    onSaved(result.level);
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center bg-slate-100 px-4 py-8 text-slate-900 dark:bg-slate-900 dark:text-slate-50">
      <OnboardingBrand />
      <h1 className="text-2xl font-bold">{copy.title}</h1>
      <p className="mt-3 text-base">
        {copy.lead}
      </p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-bold">{copy.legend}</legend>
          {levels.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={level === item.value}
              onClick={() => setLevel(item.value)}
              className={level === item.value
                ? 'rounded-lg border-2 border-blue-800 bg-blue-700 px-3 py-3 text-left text-base font-bold text-white'
                : 'rounded-lg border-2 border-slate-900 bg-white px-3 py-3 text-left text-base font-semibold text-slate-900'}
            >
              <span className="block">{item.label}</span>
              <span className={level === item.value ? 'mt-1 block text-sm font-semibold text-blue-50' : 'mt-1 block text-sm font-semibold text-slate-700'}>
                {item.hint}
              </span>
            </button>
          ))}
        </fieldset>
        <button
          type="submit"
          disabled={busy || !level}
          className="rounded-lg bg-blue-700 px-4 py-3 text-lg font-bold text-white disabled:opacity-60"
        >
          {busy ? copy.saving : copy.save}
        </button>
        {note && <p className="text-base" role="alert">{note}</p>}
      </form>
    </main>
  );
}
