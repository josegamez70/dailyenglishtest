import { useEffect, useState } from 'react';
import { loadPublicChallengeBoard } from '../dailyChallengeClient';
import { formatDuration, presentChallenge, type ChallengeEntry, type ChallengeLevel } from '../dailyChallenge';
import { firstContactCopy } from '../firstContactCopy';
import type { UiLocale } from '../locale';
import { formatPercent } from '../scoreboard';
import { SignInBox } from './SignInBox';
import { Mascot } from './Mascot';

const LEVEL_IDS: ChallengeLevel[] = ['B1', 'B2', 'C1'];

function useLocaleDocument(locale: UiLocale, title: string) {
  useEffect(() => {
    const previousLang = document.documentElement.lang;
    const previousTitle = document.title;
    document.documentElement.lang = locale;
    document.title = title;
    return () => {
      document.documentElement.lang = previousLang || 'en';
      document.title = previousTitle;
    };
  }, [locale, title]);
}

function publicAlias(alias: string): string | null {
  const trimmed = alias.trim();
  if (!trimmed || trimmed.includes('@')) return null;
  return trimmed.slice(0, 40);
}

function ChallengeBoardPreview({ locale }: { locale: UiLocale }) {
  const copy = firstContactCopy(locale).challenge;
  const [boards, setBoards] = useState<Record<ChallengeLevel, { missing: boolean; rows: ChallengeEntry[] }> | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all(LEVEL_IDS.map(async (level) => {
      const next = await loadPublicChallengeBoard(level);
      const rows = next.rows.flatMap((row) => {
        const alias = publicAlias(row.alias);
        return alias ? [{ ...row, alias, demo: false }] : [];
      });
      return [level, { missing: next.missing, rows }] as const;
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

  const unavailable = !boards || LEVEL_IDS.every((level) => boards[level].missing);
  const empty = boards && LEVEL_IDS.every((level) => !boards[level].missing && boards[level].rows.length === 0);

  return (
    <section className="mt-8" aria-labelledby="challenge-board-preview">
      <h2 id="challenge-board-preview" className="text-xl font-bold text-[#172033] dark:text-white">{copy.boardTitle}</h2>
      <p className="mt-1 text-base leading-relaxed text-slate-600 dark:text-slate-300">
        {copy.boardLead}
      </p>
      {!boards && (
        <p className="mt-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-600 dark:border-slate-400/30 dark:bg-[#22304a] dark:text-slate-300" role="status">
          {copy.boardLoading}
        </p>
      )}
      {unavailable && boards && (
        <p className="mt-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base leading-relaxed text-slate-600 dark:border-slate-400/30 dark:bg-[#22304a] dark:text-slate-300" role="note">
          {copy.boardUnavailable}
        </p>
      )}
      {empty && (
        <p className="mt-3 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-600 dark:text-slate-300">
          {copy.boardEmpty}
        </p>
      )}
      {boards && !unavailable && !empty && (
        <div className="mt-3 grid grid-cols-1 gap-4">
          {LEVEL_IDS.map((level) => {
            const board = boards[level];
            const ranked = presentChallenge(board.rows);
            return (
              <div key={level} className="rounded-2xl border border-slate-300 bg-white p-4 dark:border-slate-400/30 dark:bg-[#22304a]">
                <h3 className="text-lg font-bold text-[#172033] dark:text-white">{level}</h3>
                {board.missing && <p className="mt-2 text-base text-slate-600 dark:text-slate-300">{copy.levelUnavailable}</p>}
                {!board.missing && ranked.top.length === 0 && (
                  <p className="mt-2 text-base text-slate-600 dark:text-slate-300">{copy.nobodyFinished(level)}</p>
                )}
                {!board.missing && ranked.top.length > 0 && (
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <caption className="sr-only">{copy.caption(level)}</caption>
                      <thead>
                        <tr className="border-b border-slate-300 dark:border-slate-500">
                          <th className="py-2 pr-3 font-semibold">#</th>
                          <th className="py-2 pr-3 font-semibold">{copy.student}</th>
                          <th className="py-2 pr-3 font-semibold">%</th>
                          <th className="py-2 font-semibold">{copy.time}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ranked.top.map((row) => (
                          <tr key={`${level}-${row.alias}`} className="border-b border-slate-200 dark:border-slate-600">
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

function GuestHero({ locale, heading }: { locale: UiLocale; heading: string }) {
  const copy = firstContactCopy(locale);
  return (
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
        <Mascot id="cassie-saludo" size="sm" loading="eager" alt={copy.cassieAlt} />
        <h1 className="mascot-header-copy text-left text-3xl font-bold leading-[1.1] tracking-tight text-[#172033] dark:text-white sm:text-5xl">
          {heading}
        </h1>
      </div>
    </section>
  );
}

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

function GuestHowItWorks({ title, children }: { title: string; children: string }) {
  return (
    <section className="mt-8 rounded-2xl border border-slate-300 bg-white p-6 dark:border-slate-400/30 dark:bg-[#22304a]">
      <h2 className="text-xl font-bold text-[#172033] dark:text-white">{title}</h2>
      <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">{children}</p>
    </section>
  );
}

function GuestDisclaimer({ children }: { children: string }) {
  return (
    <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300">
      {children}
    </p>
  );
}

export function DailyChallengeGuestLanding({ locale = 'es' }: { locale?: UiLocale }) {
  const copy = firstContactCopy(locale);
  useLocaleDocument(locale, copy.challenge.title);
  return (
    <main className="w-full max-w-2xl md:max-w-3xl">
      <GuestHero locale={locale} heading={copy.challenge.heading} />
      <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
        {copy.challenge.lead}
      </p>

      <GuestLevelCards levels={LEVEL_IDS.map((id) => ({ id, title: id, text: copy.challenge.levelText(id) }))} />
      <GuestHowItWorks title={copy.challenge.howTitle}>{copy.challenge.how}</GuestHowItWorks>

      <ChallengeBoardPreview locale={locale} />

      <div className="mt-8">
        <SignInBox
          locale={locale}
          hint={copy.challenge.hint}
          submitLabel={copy.challenge.submit}
        />
      </div>

      <GuestDisclaimer>{copy.challenge.disclaimer}</GuestDisclaimer>
    </main>
  );
}

export function SituationsGuestLanding({ locale = 'es' }: { locale?: UiLocale }) {
  const copy = firstContactCopy(locale);
  useLocaleDocument(locale, copy.situations.title);
  return (
    <main className="w-full max-w-2xl md:max-w-3xl">
      <GuestHero locale={locale} heading="Real Life Situations" />
      <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
        {copy.situations.lead}
      </p>
      <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
        {copy.situations.extra}
      </p>

      <GuestLevelCards levels={LEVEL_IDS.map((id) => ({ id, title: id, text: copy.situations.levelText(id) }))} />
      <GuestHowItWorks title={copy.howTitle}>{copy.situations.how}</GuestHowItWorks>

      <div className="mt-8">
        <SignInBox
          locale={locale}
          hint={copy.situations.hint}
          submitLabel={copy.situations.submit}
        />
      </div>
      <GuestDisclaimer>{copy.situationsDisclaimer}</GuestDisclaimer>
    </main>
  );
}

export function TaskPacksGuestLanding({ locale = 'es' }: { locale?: UiLocale }) {
  const copy = firstContactCopy(locale);
  useLocaleDocument(locale, copy.packs.title);
  return (
    <main className="w-full max-w-2xl md:max-w-3xl">
      <GuestHero locale={locale} heading="Task packs" />
      <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
        {copy.packs.lead}
      </p>
      <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
        {copy.packs.email}
      </p>

      <GuestLevelCards levels={LEVEL_IDS.map((id) => ({ id, title: id, text: copy.packs.levelText(id) }))} />
      <GuestHowItWorks title={copy.howTitle}>{copy.packs.how}</GuestHowItWorks>

      <div className="mt-8">
        <SignInBox
          locale={locale}
          hint={copy.packs.hint}
          submitLabel={copy.packs.submit}
        />
      </div>
      <GuestDisclaimer>{copy.situationsDisclaimer}</GuestDisclaimer>
    </main>
  );
}

export function VideoclubGuestLanding({ locale = 'it' }: { locale?: UiLocale }) {
  const copy = firstContactCopy(locale);
  useLocaleDocument(locale, copy.videoclub.title);
  return (
    <main className="w-full max-w-2xl md:max-w-3xl">
      <GuestHero locale={locale} heading={copy.videoclub.heading} />
      <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
        {copy.videoclub.lead}
      </p>
      <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300 sm:text-lg">
        {copy.videoclub.extra}
      </p>

      <GuestHowItWorks title={copy.videoclub.howTitle}>{copy.videoclub.how}</GuestHowItWorks>

      <div className="mt-8">
        <SignInBox
          locale={locale}
          hint={copy.videoclub.hint}
          submitLabel={copy.videoclub.submit}
        />
      </div>
      <GuestDisclaimer>{copy.situationsDisclaimer}</GuestDisclaimer>
    </main>
  );
}
