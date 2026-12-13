import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { BackButton } from './BackButton';
import { DictionaryPopup, DefinedText } from './DefinedText';
import { saveVocabularyWord } from '../vocabularyStore';
import { getSupabase } from '../auth';
import { exampleCards, SITUATION_LEVELS, SITUATION_SCENARIOS, scenarioFor } from '../situations/catalog';
import { adventureById, adventureFor } from '../situations/adventures';
import { SituationAdventure } from './SituationAdventure';
import { saveSituationCompletion } from '../situationsStore';
import { completeDailySituation, loadDailyArchive, loadDailySituation, rehearseDailySituation, type DailySituationView } from '../dailySituationClient';
import { isDailyRehearsalDay, pastAdventureLabel, type PastDailyAdventure } from '../dailyArchive';
import {
  replyAudioKey,
  scenarioEnding,
  scenarioNode,
  shownTurnNumber,
  shuffleSituationOptions,
  situationMistakes,
  situationPercent,
  unitRandom,
  type SituationTurn,
} from '../situations/engine';
import type { SituationLevel, SituationOption, SituationScenario } from '../situations/types';
import '../situationsPrototype.css';

type Phase = 'pick' | 'talk' | 'done' | 'adventure';

const GUIDED_BLURB = 'She speaks, you choose a reply, then you continue.';
const ADVENTURE_BLURB = 'Your reply chooses the path, and the conversation moves on by itself.';

function rehearsalDayFromPage(): string {
  if (typeof window === 'undefined') return '';
  const value = new URLSearchParams(window.location.search).get('rehearse');
  return isDailyRehearsalDay(value) ? value : '';
}

let lineAudio: HTMLAudioElement | null = null;
let speakSerial = 0;

type VoiceRole = 'helen' | 'customer';

function stopLine() {
  speakSerial += 1;
  if (lineAudio) {
    const audio = lineAudio;
    lineAudio = null;
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  window.speechSynthesis?.cancel();
}

function pickBrowserVoice(role: VoiceRole): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const english = voices.filter((item) => item.lang.toLowerCase().startsWith('en'));
  const female = /female|ava|aria|jenny|zira|susan|samantha|victoria|karen|moira|libby/i;
  const male = /male|andrew|brian|daniel|david|guy|james|matthew|alex|fred|ryan|eric|tony/i;
  if (role === 'customer') {
    return english.find((item) => male.test(item.name) && !female.test(item.name))
      ?? english.find((item) => !female.test(item.name))
      ?? english[0];
  }
  return english.find((item) => female.test(item.name))
    ?? english.find((item) => item.lang.toLowerCase().startsWith('en-us'))
    ?? english[0];
}

function browserVoice(text: string, role: VoiceRole, onEnd: () => void) {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    onEnd();
    return;
  }
  window.speechSynthesis.cancel();
  const voice = pickBrowserVoice(role);
  if (!voice) {
    onEnd();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice.lang || 'en-US';
  utterance.rate = 0.96;
  utterance.pitch = role === 'customer' ? 0.8 : 1.05;
  utterance.voice = voice;
  utterance.onend = onEnd;
  utterance.onerror = onEnd;
  window.speechSynthesis.speak(utterance);
}

function clipSource(audioKey: string, clips?: Record<string, string>): string {
  const mapped = clips?.[audioKey];
  if (mapped) return mapped;
  if (/^https?:\/\//i.test(audioKey)) return audioKey;
  return `/situations/audio/${audioKey}.mp3`;
}

/** Prefer a stored mp3. The browser voice runs only if that file is missing. */
function speakLine(text: string, audioKey: string, role: VoiceRole, onEnd: () => void, clips?: Record<string, string>): void {
  stopLine();
  const serial = ++speakSerial;
  let settled = false;
  const finish = () => {
    if (settled || serial !== speakSerial) return;
    settled = true;
    onEnd();
  };
  const audio = new Audio(clipSource(audioKey, clips));
  lineAudio = audio;
  audio.onended = () => {
    if (lineAudio === audio) lineAudio = null;
    finish();
  };
  audio.onerror = () => {
    if (lineAudio === audio) lineAudio = null;
    browserVoice(text, role, finish);
  };
  void audio.play().catch(() => {
    if (lineAudio !== audio) return;
    finish();
  });
}

function choiceTone(correct: boolean) {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = correct ? 660 : 196;
  amp.gain.value = 0.03;
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.08);
  osc.onended = () => void ctx.close();
}

export function SituationsPage() {
  const [scenarioId, setScenarioId] = useState(SITUATION_SCENARIOS[0].id);
  const [phase, setPhase] = useState<Phase>('pick');
  const [nodeId, setNodeId] = useState('welcome');
  const [selected, setSelected] = useState<SituationOption | null>(null);
  const [turns, setTurns] = useState<SituationTurn[]>([]);
  const [endingId, setEndingId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState(true);
  const [speaker, setSpeaker] = useState<VoiceRole | null>(null);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [sounds, setSounds] = useState(false);
  const [savedWords, setSavedWords] = useState<string[]>([]);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [stepSeed, setStepSeed] = useState(1);
  const [todayLevel, setTodayLevel] = useState<SituationLevel>('B1');
  const [adventureId, setAdventureId] = useState<string | null>(null);
  const [archive, setArchive] = useState<PastDailyAdventure[]>([]);
  const [pastId, setPastId] = useState<string | null>(null);
  const [today, setToday] = useState<DailySituationView | null>(null);
  const [dailyPlay, setDailyPlay] = useState<SituationScenario | null>(null);
  const [scoreDaily, setScoreDaily] = useState(false);
  const catalogScenario = useMemo(
    () => SITUATION_SCENARIOS.find((item) => item.id === scenarioId) ?? SITUATION_SCENARIOS[0],
    [scenarioId],
  );
  const scenario = dailyPlay ?? catalogScenario;

  useEffect(() => {
    if (phase !== 'pick') return undefined;
    let ignore = false;
    setToday(null);
    const rehearsal = rehearsalDayFromPage();
    loadDailySituation(todayLevel, rehearsal || undefined).then((view) => {
      if (!ignore) setToday(view);
    }).catch(() => {
      if (!ignore) setToday(null);
    });
    return () => { ignore = true; };
  }, [phase, todayLevel]);

  useEffect(() => {
    if (phase !== 'pick') return undefined;
    let ignore = false;
    loadDailyArchive().then((rows) => {
      if (!ignore) setArchive(rows);
    }).catch(() => {
      if (!ignore) setArchive([]);
    });
    return () => { ignore = true; };
  }, [phase]);

  useEffect(() => {
    const fill = () => window.speechSynthesis?.getVoices();
    fill();
    window.speechSynthesis?.addEventListener('voiceschanged', fill);
    return () => {
      window.speechSynthesis?.removeEventListener('voiceschanged', fill);
      stopLine();
    };
  }, []);

  const node = phase === 'talk' ? scenarioNode(scenario, nodeId) : null;
  const ending = endingId ? scenarioEnding(scenario, endingId) : null;
  const shownOptions = useMemo(
    () => (node ? shuffleSituationOptions(node.options, unitRandom(stepSeed)).map((entry) => entry.item) : []),
    [node, stepSeed],
  );

  const heardNode = useRef<string | null>(null);

  const playHelen = (text: string, audioKey: string, clips = scenario.clips) => {
    setSpeaker('helen');
    speakLine(text, audioKey, 'helen', () => setSpeaker((current) => (current === 'helen' ? null : current)), clips);
  };

  const playReply = (text: string, audioKey: string) => {
    setSpeaker('customer');
    speakLine(text, audioKey, 'customer', () => setSpeaker((current) => (current === 'customer' ? null : current)), scenario.clips);
  };

  useEffect(() => {
    if (!node) return undefined;
    const clips = [node.audioKey, ...node.options.map((_, index) => replyAudioKey(node.audioKey, index))];
    for (const key of clips) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = clipSource(key, scenario.clips);
    }
    if (heardNode.current === node.id) return undefined;
    heardNode.current = node.id;
    playHelen(node.text, node.audioKey);
    return () => {
      stopLine();
    };
    // Speak only when the interlocutor's line changes. A tap may already have started it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node?.id]);

  const begin = (next: SituationScenario, daily: SituationScenario | null) => {
    const start = scenarioNode(next, next.start);
    heardNode.current = start?.id ?? null;
    flushSync(() => {
      setDailyPlay(daily);
      setScenarioId(next.id);
      setNodeId(next.start);
      setSelected(null);
      setReplyingId(null);
      setTurns([]);
      setEndingId(null);
      setSaveNote(null);
      setStepSeed(Math.floor(Math.random() * 0x7fffffff) + 1);
      setPhase('talk');
    });
    if (start) playHelen(start.text, start.audioKey, next.clips);
  };

  const openScenario = (id: string) => {
    const next = SITUATION_SCENARIOS.find((item) => item.id === id);
    if (!next) return;
    setScoreDaily(false);
    begin(next, null);
  };

  const markDailyScored = (result: { endingId: string; percent: number; quizScore: number; quizTotal: number; missionAchieved: boolean }) => {
    setScoreDaily(false);
    setToday((current) => (current ? {
      ...current,
      finished: { level: current.level, ...result },
    } : current));
  };

  const openTodayGuided = () => {
    if (!today?.situation) return;
    setAdventureId(null);
    setPastId(null);
    setScoreDaily(!today.finished);
    begin(today.situation, today.situation);
  };

  const openTodayAdventure = () => {
    if (!today?.adventure) return;
    stopLine();
    setAdventureId(null);
    setPastId(null);
    setScoreDaily(!today.finished);
    setPhase('adventure');
  };

  const commit = (option: SituationOption) => {
    if (!node || selected || replyingId) return;
    const index = node.options.findIndex((item) => item.id === option.id);
    if (index < 0) return;
    setReplyingId(option.id);
    if (sounds) choiceTone(option.quality !== 'wrong');
    const turn: SituationTurn = {
      nodeId: node.id,
      optionId: option.id,
      text: option.text,
      quality: option.quality,
      explanation: option.explanation,
    };
    setTurns((current) => [...current, turn]);
    setSpeaker('customer');
    speakLine(option.text, replyAudioKey(node.audioKey, index), 'customer', () => {
      setSpeaker(null);
      setSelected(option);
      setReplyingId(null);
    }, scenario.clips);
  };

  const goNext = () => {
    if (!selected) return;
    const target = selected.next;
    const nextEnding = scenarioEnding(scenario, target);
    setSelected(null);
    setReplyingId(null);
    if (nextEnding) {
      setEndingId(nextEnding.id);
      setPhase('done');
      stopLine();
      setSpeaker(null);
      const percent = situationPercent(turns);
      const correct = turns.filter((turn) => turn.quality === 'correct').length;
      if (scenario.situationId === 'daily' && scoreDaily && turns.length > 0) {
        const result = {
          endingId: nextEnding.id,
          percent,
          quizScore: correct,
          quizTotal: turns.length,
          missionAchieved: nextEnding.missionAchieved,
        };
        const rehearsal = rehearsalDayFromPage();
        void completeDailySituation({
          level: scenario.level,
          ...result,
          ...(rehearsal ? { day: rehearsal } : {}),
        }).then((view) => {
          if (view.ok) markDailyScored(result);
        });
      }
      void saveSituationCompletion({
        scenarioId: scenario.id,
        endingId: nextEnding.id,
        percent,
        missionAchieved: nextEnding.missionAchieved,
      }).then((saved) => {
        setSaveNote(saved.missing
          ? 'This result stays on this page. Completions are saved after the database update.'
          : saved.ok
            ? 'Saved on your account.'
            : 'The result could not be saved. It stays on this page.');
      });
      return;
    }
    const nextNode = scenarioNode(scenario, target);
    heardNode.current = nextNode?.id ?? null;
    flushSync(() => {
      setStepSeed(Math.floor(Math.random() * 0x7fffffff) + 1);
      setNodeId(target);
    });
    if (nextNode) playHelen(nextNode.text, nextNode.audioKey);
  };

  const saveWord = (word: string, meaning: string, example: string) => {
    setSavedWords((current) => (current.includes(word) ? current : [...current, word]));
    const supabase = getSupabase();
    if (!supabase) {
      setSaveNote('Saved on this page only. Vocabulary Builder needs a signed-in account, and this prototype does not write a new table.');
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        setSaveNote('Saved on this page only. Sign in on the main app to keep the word in Vocabulary Builder.');
        return;
      }
      void saveVocabularyWord({
        term: word,
        meaning,
        example,
        sourceType: 'lookup',
        lessonTitle: scenario.title,
        topic: 'At the Bank',
        level: scenario.level,
      }).then((saved) => {
        setSaveNote(saved.ok
          ? `Saved “${word}” to Vocabulary Builder.`
          : 'Could not reach Vocabulary Builder. The word stays on this page.');
      });
    });
  };

  const pastEntry = archive.find((item) => `${item.day}:${item.level}` === pastId) ?? null;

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
              <Selector
                today={today}
                level={todayLevel}
                onLevel={setTodayLevel}
                onGuided={openTodayGuided}
                onAdventure={openTodayAdventure}
                onPlay={openScenario}
                archive={archive}
                onPlayAdventure={(id) => { stopLine(); setPastId(null); setAdventureId(id); setPhase('adventure'); }}
                onPlayPast={(id) => { stopLine(); setAdventureId(null); setPastId(id); setPhase('adventure'); }}
              />
            )}
            {phase === 'adventure' && pastEntry && (
              <SituationAdventure
                adventure={pastEntry.adventure}
                clips={pastEntry.clips}
                onLeave={() => { setPastId(null); setPhase('pick'); }}
              />
            )}
            {phase === 'adventure' && today?.adventure && !adventureId && !pastId && (
              <SituationAdventure
                adventure={today.adventure}
                clips={today.clips}
                onFinished={scoreDaily ? (result) => {
                  const rehearsal = rehearsalDayFromPage();
                  void completeDailySituation({
                    level: today.level,
                    ...result,
                    ...(rehearsal ? { day: rehearsal } : {}),
                  }).then((view) => {
                    if (view.ok) markDailyScored(result);
                  });
                } : undefined}
                onLeave={() => { setPhase('pick'); }}
              />
            )}
            {phase === 'adventure' && adventureId && adventureById(adventureId) && (
              <SituationAdventure
                adventure={adventureById(adventureId)!}
                onLeave={() => { setPhase('pick'); }}
              />
            )}
            {phase === 'talk' && node && (
              <Talk
                scenario={scenario}
                nodeText={node.text}
                options={shownOptions}
                selected={selected}
                transcript={transcript}
                speaking={speaker === 'helen'}
                sounds={sounds}
                turn={shownTurnNumber(turns.length, selected !== null || replyingId !== null)}
                replyingId={replyingId}
                onToggleTranscript={() => setTranscript((value) => !value)}
                onToggleSounds={() => setSounds((value) => !value)}
                onReplay={() => playHelen(node.text, node.audioKey)}
                onReplayReply={selected ? () => {
                  const index = node.options.findIndex((item) => item.id === selected.id);
                  if (index >= 0) playReply(selected.text, replyAudioKey(node.audioKey, index));
                } : null}
                onSelect={commit}
                onNext={goNext}
                onLeave={() => { stopLine(); setPhase('pick'); }}
              />
            )}
            {phase === 'done' && ending && (
              <Summary
                scenario={scenario}
                endingTitle={ending.title}
                missionAchieved={ending.missionAchieved}
                summary={ending.summary}
                turns={turns}
                savedWords={savedWords}
                saveNote={saveNote}
                onSave={saveWord}
                onAgain={() => (scenario.situationId === 'daily' ? openTodayGuided() : openScenario(scenario.id))}
                onMenu={() => setPhase('pick')}
              />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function Selector({
  today,
  level,
  onLevel,
  onGuided,
  onAdventure,
  onPlay,
  onPlayAdventure,
  archive,
  onPlayPast,
}: {
  today: DailySituationView | null;
  level: SituationLevel;
  onLevel: (level: SituationLevel) => void;
  onGuided: () => void;
  onAdventure: () => void;
  onPlay: (scenarioId: string) => void;
  onPlayAdventure: (adventureId: string) => void;
  archive: PastDailyAdventure[];
  onPlayPast: (id: string) => void;
}) {
  const cards = exampleCards();
  const [exampleId, setExampleId] = useState('');
  const [examplesOpen, setExamplesOpen] = useState(false);
  const past = archive.find((item) => `past:${item.day}:${item.level}` === exampleId) ?? null;
  const chosen = cards.find((card) => card.id === exampleId) ?? null;
  const hasGuided = Boolean(today?.situation);
  const hasAdventure = Boolean(today?.adventure);
  const rehearsal = rehearsalDayFromPage();
  return (
    <div>
      <h1 className="mt-2 text-2xl font-bold">Real Life Situations</h1>
      <p className="mt-1 text-base">You are in the conversation. Guided choices only. Writing and speaking are coming soon.</p>
      <h2 className="mt-4 text-xl font-bold">Today's situation</h2>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Today's situation level">
        {SITUATION_LEVELS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={level === item}
            onClick={() => onLevel(item)}
            className={level === item ? 'situation-level is-selected px-3 py-2 text-sm font-bold' : 'situation-level px-3 py-2 text-sm font-bold'}
          >
            {item}
          </button>
        ))}
      </div>
      {!today && <p className="mt-2">Loading today's situation...</p>}
      {today && !today.signedIn && <p className="mt-2">Sign in to play today's situation.</p>}
      {today?.signedIn && (today.missing || (!today.situation && !today.adventure)) && !today.finished && (
        <p className="mt-2">Today's situation is not ready yet.</p>
      )}
      {rehearsal && (
        <button type="button" className="mt-2 text-sm font-bold underline" onClick={() => { void rehearseDailySituation(level, rehearsal).then(() => onLevel(level)); }}>
          Prepare rehearsal
        </button>
      )}
      {(hasGuided || hasAdventure) && (
        <div className="mt-2">
          <p className="text-lg font-bold">{today?.situation?.title ?? today?.adventure?.title}</p>
          <p className="mt-1">{today?.situation?.mission ?? today?.adventure?.briefing}</p>
          {today?.finished && (
            <p className="mt-2">You finished today's situation. {today.finished.quizScore} of {today.finished.quizTotal} replies were the clearest. {today.finished.missionAchieved ? 'Mission achieved.' : 'Mission not achieved.'} The other way is practice and does not change this score.</p>
          )}
          {hasGuided && (
            <button type="button" onClick={onGuided} className="mt-3 w-full bg-blue-800 py-3 text-lg font-bold text-white">
              Guiado
              <span className="mt-1 block text-sm font-normal">{GUIDED_BLURB}</span>
            </button>
          )}
          {hasAdventure && (
            <button type="button" onClick={onAdventure} className="mt-3 w-full border-2 border-slate-900 bg-white py-3 text-lg font-bold">
              Aventura
              <span className="mt-1 block text-sm font-normal">{ADVENTURE_BLURB}</span>
            </button>
          )}
        </div>
      )}
      <h2 className="mt-6 text-xl font-bold">Examples</h2>
      <label className="mt-2 block text-sm font-bold" htmlFor="situation-examples">Choose an example</label>
      <div className="situation-dropdown mt-1">
        <button
          id="situation-examples"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={examplesOpen}
          onClick={() => setExamplesOpen((open) => !open)}
          className="situation-select"
        >
          <span>{past ? pastAdventureLabel(past) : chosen ? chosen.title : 'Choose an example'}</span>
          <span aria-hidden="true">{examplesOpen ? '▴' : '▾'}</span>
        </button>
        {examplesOpen && (
          <ul role="listbox" aria-label="Example situations" className="situation-menu">
            {cards.map((card) => {
              const playable = Boolean(adventureFor(card.id, 'B1') || scenarioFor(card.id, 'B1'));
              return (
                <li key={card.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={exampleId === card.id}
                    onClick={() => {
                      setExampleId(card.id);
                      setExamplesOpen(false);
                    }}
                    className="situation-option"
                  >
                    {card.title}{playable ? '' : ' · Coming soon'}
                  </button>
                </li>
              );
            })}
            {archive.length > 0 && (
              <li role="presentation">
                <p className="px-3 py-2 text-sm font-bold">From previous days</p>
              </li>
            )}
            {archive.map((item) => (
              <li key={`${item.day}:${item.level}`} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={exampleId === `past:${item.day}:${item.level}`}
                  onClick={() => {
                    setExampleId(`past:${item.day}:${item.level}`);
                    setExamplesOpen(false);
                  }}
                  className="situation-option"
                >
                  {pastAdventureLabel(item)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {past && (
        <div className="situation-card mt-3 p-3">
          <img src={past.adventure.scene.image} alt={past.adventure.scene.alt} className="h-28 w-full object-cover" />
          <span className="mt-2 block text-lg font-bold">{pastAdventureLabel(past)}</span>
          <span className="mt-1 block text-sm">{past.adventure.briefing}</span>
          <button type="button" onClick={() => onPlayPast(`${past.day}:${past.level}`)} className="mt-3 w-full bg-blue-800 py-3 text-lg font-bold text-white">Play</button>
        </div>
      )}
      {chosen && (
        <div className="situation-card mt-3 p-3">
          <img src={chosen.image} alt={chosen.imageAlt} className="h-28 w-full object-cover" />
          <span className="mt-2 block text-lg font-bold">{chosen.title}</span>
          <span className="block text-sm">{chosen.titleEs}</span>
          <span className="mt-1 block text-sm">{chosen.mission}</span>
          <span className="mt-2 flex flex-wrap gap-2">
            {SITUATION_LEVELS.map((item) => {
              const adventure = adventureFor(chosen.id, item);
              const scenario = scenarioFor(chosen.id, item);
              if (adventure && scenario) {
                return (
                  <span key={item} className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => onPlay(scenario.id)} className="border-2 border-slate-900 bg-white px-3 py-2 text-sm font-bold">{item} Guiado</button>
                    <button type="button" onClick={() => onPlayAdventure(adventure.id)} className="border-2 border-slate-900 bg-white px-3 py-2 text-sm font-bold">{item} Aventura</button>
                  </span>
                );
              }
              const readyLevel = Boolean(adventure || scenario);
              return (
                <button
                  key={item}
                  type="button"
                  disabled={!readyLevel}
                  onClick={adventure ? () => onPlayAdventure(adventure.id) : scenario ? () => onPlay(scenario.id) : undefined}
                  className="border-2 border-slate-900 bg-white px-3 py-2 text-sm font-bold disabled:opacity-50"
                >
                  {readyLevel ? item : `${item} · Coming soon`}
                </button>
              );
            })}
            {SITUATION_LEVELS.some((item) => adventureFor(chosen.id, item) && scenarioFor(chosen.id, item)) && (
              <span className="basis-full text-sm">{GUIDED_BLURB} {ADVENTURE_BLURB}</span>
            )}
          </span>
        </div>
      )}
    </div>
  );
}

function Talk({
  scenario,
  nodeText,
  options,
  selected,
  transcript,
  speaking,
  sounds,
  turn,
  onToggleTranscript,
  onToggleSounds,
  replyingId,
  onReplay,
  onReplayReply,
  onSelect,
  onNext,
  onLeave,
}: {
  scenario: SituationScenario;
  nodeText: string;
  options: readonly SituationOption[];
  selected: SituationOption | null;
  transcript: boolean;
  speaking: boolean;
  sounds: boolean;
  turn: number;
  replyingId: string | null;
  onToggleTranscript: () => void;
  onToggleSounds: () => void;
  onReplay: () => void;
  onReplayReply: (() => void) | null;
  onSelect: (option: SituationOption) => void;
  onNext: () => void;
  onLeave: () => void;
}) {
  return (
    <div className="situation-turn">
      <BackButton onClick={onLeave} />
      <p className="mt-2 text-sm font-bold">{scenario.level} · Turn {turn} · {scenario.character.name}, {scenario.character.role}</p>
      <p className="text-sm">Guided · Writing and speaking coming soon</p>
      <h1 className="text-xl font-bold">{scenario.title}</h1>
      <p className="mt-1 text-sm">Mission: {scenario.mission}</p>
      <div className="situation-scene mt-3">
        <img src={scenario.scene.image} alt={scenario.scene.alt} />
        <figure className="situation-helen">
          <img src={scenario.character.portrait} alt={`${scenario.character.name}, ${scenario.character.role}`} />
          <figcaption>
            <span>{scenario.character.name.split(' ')[0]}</span>
            <div className={speaking ? 'situation-wave is-on' : 'situation-wave'} aria-hidden="true">
              <span /><span /><span /><span /><span />
            </div>
          </figcaption>
        </figure>
      </div>
      <p className="mt-1 text-xs">{scenario.scene.credit} {scenario.character.portraitCredit}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onReplay} disabled={Boolean(replyingId)} className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold disabled:opacity-60">Replay</button>
        {onReplayReply && (
          <button type="button" onClick={onReplayReply} className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold">Your reply</button>
        )}
        <button type="button" aria-pressed={transcript} onClick={onToggleTranscript} className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold">
          {transcript ? 'Hide transcript' : 'Show transcript'}
        </button>
        <button type="button" aria-pressed={sounds} onClick={onToggleSounds} className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold">
          {sounds ? 'Sounds on' : 'Sounds off'}
        </button>
      </div>
      <p className="mt-3 text-sm font-bold">{scenario.character.name}</p>
      {transcript ? (
        <p className="mt-1 text-lg"><DefinedText text={nodeText} /></p>
      ) : (
        <p className="mt-1 text-base">Transcript hidden. The voice is still playing.</p>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="situation-choice border-2 border-slate-900 bg-white px-3 py-3 text-left text-base"
            aria-pressed={selected?.id === option.id || replyingId === option.id}
            disabled={Boolean(selected) || Boolean(replyingId)}
            onClick={() => onSelect(option)}
          >
            {option.text}
          </button>
        ))}
      </div>
      {selected && (
        <div className="mt-3 border-2 border-slate-900 bg-white p-3" role="status">
          <p className="font-bold">
            {selected.quality === 'correct' ? 'A strong reply.' : selected.quality === 'partial' ? 'Possible, but not the clearest.' : 'That reply causes a problem.'}
          </p>
          <p className="mt-1">{selected.explanation}</p>
          <button type="button" onClick={onNext} className="mt-3 w-full bg-blue-800 py-2 text-lg font-bold text-white">Continue</button>
        </div>
      )}
    </div>
  );
}

function betterReply(scenario: SituationScenario, turn: SituationTurn): string {
  const node = scenario.nodes.find((item) => item.id === turn.nodeId);
  return node?.options.find((item) => item.quality === 'correct')?.text ?? '';
}

function Summary({
  scenario,
  endingTitle,
  missionAchieved,
  summary,
  turns,
  savedWords,
  saveNote,
  onSave,
  onAgain,
  onMenu,
}: {
  scenario: SituationScenario;
  endingTitle: string;
  missionAchieved: boolean;
  summary: string;
  turns: SituationTurn[];
  savedWords: string[];
  saveNote: string | null;
  onSave: (word: string, meaning: string, example: string) => void;
  onAgain: () => void;
  onMenu: () => void;
}) {
  const mistakes = situationMistakes(turns);
  const correct = turns.filter((turn) => turn.quality === 'correct').length;
  return (
    <div>
      <BackButton onClick={onMenu} />
      <h1 className="mt-2 text-2xl font-bold">Mission evaluation</h1>
      <p className="mt-1 text-lg font-bold">{endingTitle}</p>
      <p className="mt-2 text-3xl font-bold">{correct} of {turns.length} replies were the clearest</p>
      <p className="mt-2 text-lg font-bold">{missionAchieved ? 'Mission achieved.' : 'Mission not achieved.'}</p>
      <p className="mt-1">{summary}</p>
      <h2 className="mt-4 text-xl font-bold">Steps to repair</h2>
      {mistakes.length === 0 ? <p className="mt-1">Every reply was the clearest one.</p> : (
        <ol className="mt-2 list-decimal space-y-3 pl-5">
          {mistakes.map((turn) => (
            <li key={`${turn.nodeId}-${turn.optionId}`}>
              <p><span className="font-bold">You said:</span> {turn.text}</p>
              <p className="mt-1"><span className="font-bold">A clearer reply:</span> {betterReply(scenario, turn)}</p>
              <p className="mt-1">{turn.explanation}</p>
            </li>
          ))}
        </ol>
      )}
      <h2 className="mt-4 text-xl font-bold">Key vocabulary</h2>
      <ul className="mt-2 space-y-2">
        {scenario.vocabulary.map((item) => (
          <li key={item.word} className="border-2 border-slate-900 bg-white p-2">
            <p><DefinedText text={item.word} /> — {item.meaning}</p>
            <p className="text-sm">{item.example}</p>
            <button type="button" onClick={() => onSave(item.word, item.meaning, item.example)} className="mt-1 text-sm font-bold underline">
              {savedWords.includes(item.word) ? 'Saved on this page' : 'Save word'}
            </button>
          </li>
        ))}
      </ul>
      {saveNote && <p className="mt-2 text-sm" role="status">{saveNote}</p>}
      <h2 className="mt-4 text-xl font-bold">Useful expressions</h2>
      <ul className="mt-1 list-disc pl-5">
        {scenario.expressions.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <p className="mt-4 text-sm">Writing and speaking are coming soon. Guided choices are the mode you just played.</p>
      {scenario.situationId === 'daily' ? (
        <p className="mt-3">Today's attempt is saved. One visit a day.</p>
      ) : (
        <button type="button" onClick={onAgain} className="mt-3 w-full bg-blue-800 py-2 font-bold text-white">Try this level again</button>
      )}
      <button type="button" onClick={onMenu} className="mt-2 w-full border-2 border-slate-900 bg-white py-2 font-bold">All situations</button>
    </div>
  );
}
