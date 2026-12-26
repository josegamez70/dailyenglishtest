import { useState } from 'react';
import { completeFirstLevel, type FirstLevel } from '../firstLevel';

const LEVELS: { value: FirstLevel; label: string; hint: string }[] = [
  { value: 'B1', label: 'B1', hint: 'I can handle everyday English.' },
  { value: 'B2', label: 'B2', hint: 'I can follow longer texts and conversations.' },
  { value: 'C1', label: 'C1', hint: 'I can follow detailed English with ease.' },
];

/** Required step after the first username, before the rest of the app. */
export function LevelGate({ onSaved }: { onSaved: (level: FirstLevel) => void }) {
  const [level, setLevel] = useState<FirstLevel | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const save = async () => {
    if (busy || !level) return;
    setBusy(true);
    setNote(null);
    const result = await completeFirstLevel(level);
    setBusy(false);
    if (!result.ok) {
      setNote(result.message);
      return;
    }
    onSaved(result.level);
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
      <h1 className="text-2xl font-bold">Choose your English level</h1>
      <p className="mt-3 text-base">
        This sets your practice and your daily Task packs. You can change it later on Profile, and you can turn the daily email off on Tasks.
      </p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-bold">English level</legend>
          {LEVELS.map((item) => (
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
          {busy ? 'Saving...' : 'Save level'}
        </button>
        {note && <p className="text-base" role="alert">{note}</p>}
      </form>
    </main>
  );
}
