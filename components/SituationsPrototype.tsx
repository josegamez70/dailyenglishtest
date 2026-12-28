import { useEffect, useMemo, useRef, useState } from 'react';
import { DictionaryPopup } from './DefinedText';
import { adventureById } from '../situations/adventures';
import { SITUATION_CARDS, SITUATION_LEVELS, SITUATION_SCENARIOS } from '../situations/catalog';
import {
  categoryCards,
  drawCategoryVisit,
  mergeSituationBank,
  scenarioToTraining,
  type SituationBankItem,
} from '../situations/training';
import { SituationAdventure, type TrainingFinish } from './SituationAdventure';
import { SituationBriefing } from './SituationBriefing';
import { saveSituationCompletion } from '../situationsStore';
import { completeDailySituation, loadArchivedDailyExample, loadArchivedDailyExamples, loadDailySituation, type ArchivedDailyExampleView, type DailySituationView } from '../dailySituationClient';
import type { Adventure, AdventureMode } from '../situations/adventure';
import type { SituationLevel } from '../situations/types';
import { sectionHeaderMascotId } from '../mascot';
import { Mascot } from './Mascot';
import '../situationsPrototype.css';

type PlaySource = 'daily' | 'bank';

type Session = {
  adventure: Adventure;
  clips?: Record<string, string>;
  clipFolder: 'adv' | 'files';
  source: PlaySource;
  placeId: string;
  itemId: string;
  scenarioId: string;
  mode?: AdventureMode;
};

function CoverStill({ src, alt, title }: { src: string; alt: string; title: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="situation-cover-fallback" aria-hidden="true">
        <span>{title}</span>
      </span>
    );
  }
  return (
    <img
      className="situation-cover-photo"
      src={src}
      alt={alt}
      width={1280}
      height={720}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export function SituationsPage() {
  const [phase, setPhase] = useState<'pick' | 'play'>('pick');
  const [todayLevel, setTodayLevel] = useState<SituationLevel>('B1');
  const [today, setToday] = useState<DailySituationView | null>(null);
  const [archives, setArchives] = useState<ArchivedDailyExampleView[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [briefing, setBriefing] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const lastDrawn = useRef<Record<string, string>>({});
  const drawKey = (placeId: string, level: SituationLevel) => `${placeId}:${level}`;
  const dailySaved = useRef(false);

  const bank = useMemo(() => mergeSituationBank(archives), [archives]);
  const categories = useMemo(() => categoryCards(bank), [bank]);

  useEffect(() => {
    if (phase !== 'pick') return undefined;
    let ignore = false;
    setToday(null);
    loadDailySituation(todayLevel).then((view) => {
      if (!ignore) setToday(view);
    }).catch(() => {
      if (!ignore) setToday(null);
    });
    return () => { ignore = true; };
  }, [phase, todayLevel]);

  useEffect(() => {
    if (phase !== 'pick') return undefined;
    let ignore = false;
    loadArchivedDailyExamples().then((view) => {
      if (!ignore) setArchives(view.examples);
    }).catch(() => {
      if (!ignore) setArchives([]);
    });
    return () => { ignore = true; };
  }, [phase]);

  const openSession = (next: Session, mode: AdventureMode) => {
    dailySaved.current = false;
    setBriefing(null);
    setSession({ ...next, mode });
    setPhase('play');
    setNote(null);
    window.scrollTo({ top: 0 });
  };

  const presentBriefing = (next: Session) => {
    setSession(null);
    setPhase('pick');
    setBriefing(next);
    setNote(null);
  };

  const openToday = () => {
    if (!today?.situation) return;
    presentBriefing({
      adventure: scenarioToTraining(today.situation),
      clips: today.situation.clips,
      clipFolder: 'files',
      source: 'daily',
      placeId: today.situation.situationId === 'daily' || today.situation.situationId === 'archive'
        ? (SITUATION_CARDS.find((card) => card.title === today.situation?.title)?.id ?? 'daily')
        : today.situation.situationId,
      itemId: today.situation.id,
      scenarioId: today.situation.id,
    });
  };

  const playItem = async (item: SituationBankItem) => {
    setBusy(true);
    setNote(null);
    try {
      if (item.kind === 'adventure') {
        const adventure = adventureById(item.sourceId);
        if (!adventure) {
          setNote('That visit is not available.');
          return;
        }
        lastDrawn.current[drawKey(item.placeId, todayLevel)] = item.id;
        presentBriefing({
          adventure,
          clipFolder: 'adv',
          source: 'bank',
          placeId: item.placeId,
          itemId: item.id,
          scenarioId: adventure.id,
        });
        return;
      }
      if (item.kind === 'scenario') {
        const scenario = SITUATION_SCENARIOS.find((entry) => entry.id === item.sourceId);
        if (!scenario) {
          setNote('That visit is not available.');
          return;
        }
        lastDrawn.current[drawKey(item.placeId, todayLevel)] = item.id;
        presentBriefing({
          adventure: scenarioToTraining(scenario),
          clips: scenario.clips,
          clipFolder: 'files',
          source: 'bank',
          placeId: item.placeId,
          itemId: item.id,
          scenarioId: scenario.id,
        });
        return;
      }
      if (!item.day) {
        setNote('That visit is not available.');
        return;
      }
      const loaded = await loadArchivedDailyExample(item.day, item.level);
      if (!loaded.example?.situation) {
        setNote(loaded.message || 'That visit is not available.');
        return;
      }
      lastDrawn.current[drawKey(item.placeId, todayLevel)] = item.id;
      presentBriefing({
        adventure: scenarioToTraining(loaded.example.situation),
        clips: loaded.example.situation.clips,
        clipFolder: 'files',
        source: 'bank',
        placeId: item.placeId,
        itemId: item.id,
        scenarioId: loaded.example.situation.id,
      });
    } catch {
      setNote('That visit is not available.');
    } finally {
      setBusy(false);
    }
  };

  const drawCategory = (placeId: string) => {
    const item = drawCategoryVisit(bank, placeId, todayLevel, lastDrawn.current[drawKey(placeId, todayLevel)] ?? null);
    if (!item) {
      setNote('This category has no visits yet. Past daily situations join it the next day.');
      return;
    }
    void playItem(item);
  };

  const finish = (result: TrainingFinish) => {
    if (!session) return;
    if (session.source === 'daily' && !dailySaved.current && today && !today.finished) {
      dailySaved.current = true;
      void completeDailySituation({
        level: session.adventure.level,
        endingId: result.endingId,
        percent: result.percent,
        quizScore: result.quizScore,
        quizTotal: result.quizTotal,
        missionAchieved: result.missionAchieved,
      });
    }
    void saveSituationCompletion({
      scenarioId: session.scenarioId,
      endingId: result.endingId,
      percent: result.percent,
      missionAchieved: result.missionAchieved,
    });
  };

  const leave = () => {
    setSession(null);
    setBriefing(null);
    setPhase('pick');
    window.scrollTo({ top: 0 });
  };

  const ready = Boolean(today?.signedIn && today.situation && !today.finished);
  const todayCard = today?.situation
    ? SITUATION_CARDS.find((card) => card.title === today.situation?.title) ?? null
    : null;

  return (
    <main className="situation-page px-3 py-4">
      <DictionaryPopup />
      <div className="mx-auto w-full max-w-3xl">
        <div className="situation-window">
          <div className="situation-titlebar">
            <span>Real Life Situations</span>
            <span aria-hidden="true"><i /><i /><i /></span>
          </div>
          <div className="situation-body">
            {phase === 'pick' && (
              <div>
                <div className="mascot-header mt-2 justify-start">
                  <Mascot id={sectionHeaderMascotId('situations')} size="sm" loading="eager" />
                  <h1 className="mascot-header-copy text-2xl font-bold">Real Life Situations</h1>
                </div>
                <p className="mt-1 text-base">Play today's visit, then open a category. Every visit opens a mission briefing. Choose TRAINING, CHALLENGE, or EXPERT.</p>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Situation level">
                  {SITUATION_LEVELS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={todayLevel === item}
                      onClick={() => setTodayLevel(item)}
                      className={todayLevel === item ? 'situation-level is-selected px-3 py-2 text-sm font-bold' : 'situation-level px-3 py-2 text-sm font-bold'}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <section className="situation-daily mt-4" aria-labelledby="situation-daily-title">
                  <div className="situation-section-head">
                    <h2 id="situation-daily-title" className="text-xl font-bold">Today's situation</h2>
                    <span className="situation-daily-badge">Today</span>
                  </div>
                  {!today && <p className="mt-2">Loading today's situation...</p>}
                  {today && !today.signedIn && <p className="mt-2">Sign in to play today's situation.</p>}
                  {today?.signedIn && (today.missing || !today.situation) && !today.finished && (
                    <p className="mt-2">Today's situation is not ready yet.</p>
                  )}
                  {today?.situation && (ready || today.finished) && (
                    <button type="button" className="situation-sleeve situation-sleeve-featured" onClick={openToday}>
                      <span className="situation-cover">
                        <CoverStill
                          src={today.situation.scene.image || todayCard?.image || '/situations/hotel.jpg'}
                          alt={today.situation.scene.alt || todayCard?.imageAlt || "Today's situation"}
                          title={today.situation.title}
                        />
                        <span className="situation-cover-title">{today.situation.title}</span>
                      </span>
                      <span className="situation-sleeve-body">
                        <span className="block text-lg font-bold">{today.situation.title}</span>
                        <span className="mt-1 block text-sm">{today.situation.mission}</span>
                        <span className="situation-badge-pill">Level {today.situation.level}</span>
                        <span className="situation-badge-pill">Mission briefing</span>
                        {today.finished && (
                          <span className="mt-2 block text-sm">
                            You finished today's situation. {today.finished.quizScore} of {today.finished.quizTotal} replies were the clearest. {today.finished.missionAchieved ? 'Mission achieved.' : 'Mission not achieved.'}
                          </span>
                        )}
                        <span className="mt-2 block text-sm font-bold">{today.finished ? 'See the visit' : 'Open briefing'}</span>
                      </span>
                    </button>
                  )}
                </section>
                <div className="situation-section-split" aria-hidden="true" />
                <section className="situation-examples" aria-labelledby="situation-bank-title">
                  <div className="situation-section-head">
                    <h2 id="situation-bank-title" className="text-xl font-bold">Examples</h2>
                    <span className="situation-examples-badge">12 categories</span>
                  </div>
                  <p className="mt-1 text-sm">One card for each category. Past daily situations join the matching card the next day. Tap a card to open the chosen level. Tap again for a different visit when more than one is available.</p>
                  <div className="situation-shelf mt-3">
                    {categories.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className="situation-sleeve"
                        disabled={busy || card.count === 0}
                        onClick={() => drawCategory(card.id)}
                      >
                        <span className="situation-cover">
                          <CoverStill src={card.image} alt={card.imageAlt} title={card.title} />
                          <span className="situation-cover-title">{card.title}</span>
                        </span>
                        <span className="situation-sleeve-body">
                          <span className="block text-base font-bold">{card.title}</span>
                          <span className="mt-1 block text-sm">{card.titleEs}</span>
                          <span className="mt-1 block text-sm">{card.mission}</span>
                          <span className="situation-badge-pill">
                            {card.count === 0 ? 'No visits yet' : `${card.count} visit${card.count === 1 ? '' : 's'}`}
                          </span>
                          {card.levels.length > 0 && (
                            <span className="situation-badge-pill">{card.levels.join(' · ')}</span>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                  {busy && <p className="mt-2 text-sm" role="status">Drawing a visit...</p>}
                  {note && <p className="mt-2 text-sm" role="status">{note}</p>}
                </section>
              </div>
            )}
            {phase === 'play' && session?.mode && (
              <SituationAdventure
                key={`${session.itemId}-${session.mode}`}
                adventure={session.adventure}
                clips={session.clips}
                clipFolder={session.clipFolder}
                initialMode={session.mode}
                onLeave={leave}
                onComplete={finish}
                onDrawAgain={session.source === 'bank' ? () => drawCategory(session.placeId) : undefined}
              />
            )}
          </div>
        </div>
      </div>
      {briefing && phase === 'pick' && (
        <SituationBriefing
          key={briefing.itemId}
          adventure={briefing.adventure}
          onClose={() => setBriefing(null)}
          onChooseMode={(mode) => openSession(briefing, mode)}
        />
      )}
    </main>
  );
}
