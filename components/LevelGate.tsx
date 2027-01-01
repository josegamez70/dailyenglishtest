import { useEffect, useState } from 'react';
import { completeFirstLevel, type FirstLevel } from '../firstLevel';
import { OnboardingBrand } from './OnboardingBrand';

const LEVELS: { value: FirstLevel; label: string; hint: string }[] = [
  { value: 'B1', label: 'B1', hint: 'Puedo desenvolverme con el inglés del día a día.' },
  { value: 'B2', label: 'B2', hint: 'Puedo seguir textos y conversaciones más largos.' },
  { value: 'C1', label: 'C1', hint: 'Puedo seguir inglés detallado con facilidad.' },
];

function levelSaveErrorEs(message: string): string {
  if (message === 'Choose B1, B2, or C1.') return 'Elige B1, B2 o C1.';
  if (message === 'Sign in to choose a level.') return 'Entra para elegir un nivel.';
  if (message === 'Could not save that level. Try again.') return 'No se pudo guardar ese nivel. Inténtalo de nuevo.';
  return message;
}

/** Required step after the first username, before the rest of the app. */
export function LevelGate({ onSaved }: { onSaved: (level: FirstLevel) => void }) {
  const [level, setLevel] = useState<FirstLevel | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = 'es';
    return () => {
      document.documentElement.lang = previous || 'en';
    };
  }, []);

  const save = async () => {
    if (busy || !level) return;
    setBusy(true);
    setNote(null);
    const result = await completeFirstLevel(level);
    setBusy(false);
    if (!result.ok) {
      setNote(levelSaveErrorEs(result.message));
      return;
    }
    onSaved(result.level);
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center bg-slate-100 px-4 py-8 text-slate-900 dark:bg-slate-900 dark:text-slate-50">
      <OnboardingBrand />
      <h1 className="text-2xl font-bold">Elige tu nivel de inglés</h1>
      <p className="mt-3 text-base">
        Esto configura tu práctica y tus Task packs diarios. Puedes cambiar el nivel más tarde en Profile. El correo diario «Your English for today» llega a las 08:00 (hora de Madrid). Puedes apagarlo en Profile, en Daily email.
      </p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-bold">Nivel de inglés</legend>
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
          {busy ? 'Guardando...' : 'Guardar nivel'}
        </button>
        {note && <p className="text-base" role="alert">{note}</p>}
      </form>
    </main>
  );
}
