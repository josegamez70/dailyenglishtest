import { useEffect, useState } from 'react';
import { loadPublicChallengeBoard } from '../dailyChallengeClient';
import { formatDuration, presentChallenge, type ChallengeEntry, type ChallengeLevel } from '../dailyChallenge';
import { formatPercent } from '../scoreboard';
import { SignInBox } from './SignInBox';
import { Mascot } from './Mascot';

const LEVELS: { id: ChallengeLevel; title: string; text: string }[] = [
  { id: 'B1', title: 'B1', text: 'Reading, listening y grammar de nivel B1.' },
  { id: 'B2', title: 'B2', text: 'Reading, listening y grammar de nivel B2.' },
  { id: 'C1', title: 'C1', text: 'Reading, listening y grammar de nivel C1.' },
];

function useSpanishDocument(title: string) {
  useEffect(() => {
    const previousLang = document.documentElement.lang;
    const previousTitle = document.title;
    document.documentElement.lang = 'es';
    document.title = title;
    return () => {
      document.documentElement.lang = previousLang || 'en';
      document.title = previousTitle;
    };
  }, [title]);
}

function publicAlias(alias: string): string | null {
  const trimmed = alias.trim();
  if (!trimmed || trimmed.includes('@')) return null;
  return trimmed.slice(0, 40);
}

function ChallengeBoardPreview() {
  const [boards, setBoards] = useState<Record<ChallengeLevel, { missing: boolean; rows: ChallengeEntry[] }> | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all(LEVELS.map(async (level) => {
      const next = await loadPublicChallengeBoard(level.id);
      const rows = next.rows.flatMap((row) => {
        const alias = publicAlias(row.alias);
        return alias ? [{ ...row, alias, demo: false }] : [];
      });
      return [level.id, { missing: next.missing, rows }] as const;
    })).then((entries) => {
      if (!ignore) setBoards(Object.fromEntries(entries) as Record<ChallengeLevel, { missing: boolean; rows: ChallengeEntry[] }>);
    }).catch(() => {
      if (!ignore) {
        setBoards({
          B1: { missing: true, rows: [] },
          B2: { missing: true, rows: [] },
          C1: { missing: true, rows: [] },
        });
      }
    });
    return () => { ignore = true; };
  }, []);

  const unavailable = !boards || LEVELS.every((level) => boards[level.id].missing);
  const empty = boards && LEVELS.every((level) => !boards[level.id].missing && boards[level.id].rows.length === 0);

  return (
    <section className="mt-8" aria-labelledby="challenge-board-preview">
      <h2 id="challenge-board-preview" className="text-xl font-bold text-[#172033] dark:text-white">Marcador de hoy</h2>
      <p className="mt-1 text-base leading-relaxed text-slate-600 dark:text-slate-300">
        El porcentaje y el tiempo de cada intento puntuado van al marcador. Un tiempo más corto desempata si el porcentaje coincide.
      </p>
      {!boards && (
        <p className="mt-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-600 dark:border-slate-400/30 dark:bg-[#22304a] dark:text-slate-300" role="status">
          Cargando el marcador de hoy…
        </p>
      )}
      {unavailable && boards && (
        <p className="mt-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base leading-relaxed text-slate-600 dark:border-slate-400/30 dark:bg-[#22304a] dark:text-slate-300" role="note">
          El marcador de hoy no está disponible ahora. Aquí no hay puntuaciones ni nombres de ejemplo.
        </p>
      )}
      {empty && (
        <p className="mt-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-600 dark:border-slate-400/30 dark:bg-[#22304a] dark:text-slate-300">
          Todavía no hay resultados en el marcador de hoy.
        </p>
      )}
      {boards && !unavailable && !empty && (
        <div className="mt-3 grid grid-cols-1 gap-4">
          {LEVELS.map((level) => {
            const board = boards[level.id];
            const ranked = presentChallenge(board.rows);
            return (
              <div key={level.id} className="rounded-2xl border border-slate-300 bg-white p-4 dark:border-slate-400/30 dark:bg-[#22304a]">
                <h3 className="text-lg font-bold text-[#172033] dark:text-white">{level.id}</h3>
                {board.missing && <p className="mt-2 text-base text-slate-600 dark:text-slate-300">Este nivel no está disponible ahora.</p>}
                {!board.missing && ranked.top.length === 0 && (
                  <p className="mt-2 text-base text-slate-600 dark:text-slate-300">Nadie ha terminado todavía el reto de hoy en {level.id}.</p>
                )}
                {!board.missing && ranked.top.length > 0 && (
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <caption className="sr-only">Marcador de hoy en {level.id}</caption>
                      <thead>
                        <tr className="border-b border-slate-300 dark:border-slate-500">
                          <th className="py-2 pr-3 font-semibold">#</th>
                          <th className="py-2 pr-3 font-semibold">Alumno</th>
                          <th className="py-2 pr-3 font-semibold">%</th>
                          <th className="py-2 font-semibold">Tiempo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ranked.top.map((row) => (
                          <tr key={`${level.id}-${row.alias}`} className="border-b border-slate-200 dark:border-slate-600">
                            <td className="py-2 pr-3 font-bold">{row.rank}</td>
                            <td className="py-2 pr-3 font-semibold">{row.alias}</td>
                            <td className="py-2 pr-3">{formatPercent(row.correct, row.total, true)}</td>
                            <td className="py-2">{formatDuration(row.seconds)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function DailyChallengeGuestLanding() {
  useSpanishDocument('El reto de hoy · Daily English Test');
  return (
    <main className="w-full max-w-2xl md:max-w-3xl">
      <section className="px-1 pt-5 text-center sm:pt-8">
        <img
          src="/logo-det-512.webp"
          alt="Daily English Test"
          width={512}
          height={512}
          decoding="async"
          className="mx-auto mb-4 h-[160px] w-[160px] sm:mb-6 sm:h-[224px] sm:w-[224px]"
        />
        <div className="mascot-header mx-auto max-w-lg">
          <Mascot id="cassie-saludo" size="sm" loading="eager" />
          <h1 className="mascot-header-copy text-left text-3xl font-bold leading-[1.1] tracking-tight text-[#172033] dark:text-white sm:text-5xl">
            El reto de hoy
          </h1>
        </div>
        <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
          Reading, listening y grammar en tu nivel (B1, B2 o C1). Un solo intento puntuado. Se renueva cada medianoche (Madrid)
        </p>
      </section>

      <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {LEVELS.map((level) => (
          <li
            key={level.id}
            className="rounded-2xl border border-slate-300 bg-white p-6 text-left dark:border-slate-400/30 dark:bg-[#22304a]"
          >
            <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">{level.title}</p>
            <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">{level.text}</p>
          </li>
        ))}
      </ul>

      <section className="mt-8 rounded-2xl border border-slate-300 bg-white p-6 dark:border-slate-400/30 dark:bg-[#22304a]">
        <h2 className="text-xl font-bold text-[#172033] dark:text-white">Cómo funciona</h2>
        <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          El reloj empieza al elegir nivel. El porcentaje y el tiempo van al marcador.
        </p>
      </section>

      <ChallengeBoardPreview />

      <div className="mt-8">
        <SignInBox
          locale="es"
          hint="Te enviamos un enlace para entrar. Sin contraseña. Gratis"
          submitLabel="Quiero hacer el reto de hoy"
        />
      </div>

      <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300">
        Daily English Test es práctica de inglés. No es un certificador oficial de B1, B2 o C1 y no concede certificados.
      </p>
    </main>
  );
}

const GUEST_HINT = 'Te enviamos un enlace para entrar. Sin contraseña.';

const SITUATION_LEVELS: { id: ChallengeLevel; title: string; text: string }[] = [
  { id: 'B1', title: 'B1', text: 'Diálogos de la vida real de nivel B1, con audio y vocabulario, en los que eliges tus respuestas.' },
  { id: 'B2', title: 'B2', text: 'Diálogos de la vida real de nivel B2, con audio y vocabulario, en los que eliges tus respuestas.' },
  { id: 'C1', title: 'C1', text: 'Diálogos de la vida real de nivel C1, con audio y vocabulario, en los que eliges tus respuestas.' },
];

const PACK_LEVELS: { id: ChallengeLevel; title: string; text: string }[] = [
  { id: 'B1', title: 'B1', text: 'Reading, Listening y Grammar de nivel B1.' },
  { id: 'B2', title: 'B2', text: 'Reading, Listening y Grammar de nivel B2.' },
  { id: 'C1', title: 'C1', text: 'Reading, Listening y Grammar de nivel C1.' },
];

function GuestLevelCards({ levels }: { levels: { id: ChallengeLevel; title: string; text: string }[] }) {
  return (
    <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
      {levels.map((level) => (
        <li
          key={level.id}
          className="rounded-2xl border border-slate-300 bg-white p-6 text-left dark:border-slate-400/30 dark:bg-[#22304a]"
        >
          <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">{level.title}</p>
          <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">{level.text}</p>
        </li>
      ))}
    </ul>
  );
}

function GuestHowItWorks({ children }: { children: string }) {
  return (
    <section className="mt-8 rounded-2xl border border-slate-300 bg-white p-6 dark:border-slate-400/30 dark:bg-[#22304a]">
      <h2 className="text-xl font-bold text-[#172033] dark:text-white">Cómo funciona</h2>
      <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">{children}</p>
    </section>
  );
}

function GuestDisclaimer() {
  return (
    <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300">
      En Daily English Test practicas inglés. No es una entidad oficial de certificación de B1, B2 o C1 y no expide certificados.
    </p>
  );
}

export function SituationsGuestLanding() {
  useSpanishDocument('Real Life Situations · Daily English Test');
  return (
    <main className="w-full max-w-2xl md:max-w-3xl">
      <section className="px-1 pt-5 text-center sm:pt-8">
        <img
          src="/logo-det-512.webp"
          alt="Daily English Test"
          width={512}
          height={512}
          decoding="async"
          className="mx-auto mb-4 h-[160px] w-[160px] sm:mb-6 sm:h-[224px] sm:w-[224px]"
        />
        <div className="mascot-header mx-auto max-w-lg">
          <Mascot id="cassie-saludo" size="sm" loading="eager" />
          <h1 className="mascot-header-copy text-left text-3xl font-bold leading-[1.1] tracking-tight text-[#172033] dark:text-white sm:text-5xl">
            Real Life Situations
          </h1>
        </div>
        <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
          Cada día encontrarás un diálogo de la vida real adaptado a tu nivel (B1, B2 o C1). Escucha el audio, elige tus respuestas y revisa al final el vocabulario de la situación.
        </p>
        <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
          También puedes practicar con ejemplos de 12 categorías. Al final verás cuántas de tus respuestas fueron las más naturales.
        </p>
      </section>

      <GuestLevelCards levels={SITUATION_LEVELS} />
      <GuestHowItWorks>
        Lee la descripción de la misión, elige el modo TRAINING, CHALLENGE o EXPERT y practica el diálogo con audio. Las situaciones diarias se añaden al día siguiente a su categoría.
      </GuestHowItWorks>

      <div className="mt-8">
        <SignInBox
          locale="es"
          hint={GUEST_HINT}
          submitLabel="Quiero practicar Real Life Situations"
        />
      </div>
      <GuestDisclaimer />
    </main>
  );
}

export function TaskPacksGuestLanding() {
  useSpanishDocument('Task packs · Daily English Test');
  return (
    <main className="w-full max-w-2xl md:max-w-3xl">
      <section className="px-1 pt-5 text-center sm:pt-8">
        <img
          src="/logo-det-512.webp"
          alt="Daily English Test"
          width={512}
          height={512}
          decoding="async"
          className="mx-auto mb-4 h-[160px] w-[160px] sm:mb-6 sm:h-[224px] sm:w-[224px]"
        />
        <div className="mascot-header mx-auto max-w-lg">
          <Mascot id="cassie-saludo" size="sm" loading="eager" />
          <h1 className="mascot-header-copy text-left text-3xl font-bold leading-[1.1] tracking-tight text-[#172033] dark:text-white sm:text-5xl">
            Task packs
          </h1>
        </div>
        <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
          Cada pack incluye un ejercicio de Reading, otro de Listening y otro de Grammar de tu nivel (B1, B2 o C1). Abre la tarjeta del pack para hacer las actividades.
        </p>
        <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
          Si tienes activado el correo diario, cada día a las 08:00 (hora de Madrid) recibirás “Your English for today” con tus Task packs y otros apartados, que puedes elegir en Profile.
        </p>
      </section>

      <GuestLevelCards levels={PACK_LEVELS} />
      <GuestHowItWorks>
        En Tasks eliges si quieres recibir packs cada día o cada semana. Con la opción diaria, puedes elegir entre 1 y 3 packs al día; con la semanal, recibes un pack. Se conservan los packs de los últimos 5 días en los que se crearon packs. Abrir un pack no consume lecciones.
      </GuestHowItWorks>

      <div className="mt-8">
        <SignInBox
          locale="es"
          hint={GUEST_HINT}
          submitLabel="Quiero practicar con Task packs"
        />
      </div>
      <GuestDisclaimer />
    </main>
  );
}
