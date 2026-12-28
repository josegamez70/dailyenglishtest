import { useEffect, useRef, useState } from 'react';
import { BackButton } from './BackButton';
import { DefinedText } from './DefinedText';
import { saveVocabularyWord } from '../vocabularyStore';
import {
  adventureNode,
  adventureOutcome,
  type Adventure,
  type AdventureMode,
  type AdventureOption,
} from '../situations/adventure';
import { ADVENTURE_MODES } from '../situations/briefing';
import { trainingClipUrl, trainingScore } from '../situations/training';
import { resultEncouragement, resultMascotId } from '../mascot';
import { Mascot } from './Mascot';

type TalkTurn = {
  nodeId: string;
  optionId: string;
  text: string;
  quality: AdventureOption['quality'];
  review: string;
};

type ChatLine = {
  who: 'them' | 'you';
  name: string;
  text: string;
  audioKey: string;
};

export type TrainingFinish = {
  endingId: string;
  percent: number;
  quizScore: number;
  quizTotal: number;
  missionAchieved: boolean;
};

type VoiceRole = 'helen' | 'customer';

const MODES = ADVENTURE_MODES;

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

export function SituationAdventure({
  adventure,
  clips,
  clipFolder = 'adv',
  initialMode,
  onLeave,
  onComplete,
  onDrawAgain,
}: {
  adventure: Adventure;
  clips?: Record<string, string>;
  clipFolder?: 'adv' | 'files';
  initialMode?: AdventureMode;
  onLeave: () => void;
  onComplete?: (finish: TrainingFinish) => void;
  onDrawAgain?: () => void;
}) {
  const [mode, setMode] = useState<AdventureMode | null>(initialMode ?? null);
  const booted = useRef(false);
  const [nodeId, setNodeId] = useState(adventure.start);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [turns, setTurns] = useState<TalkTurn[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [objectives, setObjectives] = useState<string[]>([]);
  const [heard, setHeard] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [transcript, setTranscript] = useState(false);
  const [transcriptUsed, setTranscriptUsed] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [replays, setReplays] = useState(0);
  const [timeouts, setTimeouts] = useState(0);
  const [seconds, setSeconds] = useState(20);
  const [savedWords, setSavedWords] = useState<string[]>([]);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [listenPick, setListenPick] = useState<string | null>(null);
  const [replayingAll, setReplayingAll] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const serial = useRef(0);
  const lock = useRef(false);
  const chatRef = useRef<ChatLine[]>([]);
  const finished = useRef(false);
  chatRef.current = chat;

  const node = done ? null : adventureNode(adventure, nodeId);
  const outcome = done ? adventureOutcome(adventure, done) : null;
  const showText = mode === 'training' || transcript;
  const replayLimit = mode === 'expert' ? 2 : null;
  const openObjective = adventure.objectives.find((item) => !objectives.includes(item.id));

  const stop = () => {
    serial.current += 1;
    audioRef.current?.pause();
    audioRef.current = null;
    window.speechSynthesis?.cancel();
    setPaused(false);
  };

  const playKey = (key: string, text: string, role: VoiceRole, onEnd?: () => void) => {
    const mine = ++serial.current;
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
    const audio = new Audio(trainingClipUrl(key, clips, clipFolder));
    audioRef.current = audio;
    setPaused(false);
    let settled = false;
    const finish = () => {
      if (settled || serial.current !== mine) return;
      settled = true;
      onEnd?.();
    };
    audio.onended = finish;
    audio.onerror = () => {
      if (serial.current !== mine) return;
      browserVoice(text, role, finish);
    };
    void audio.play().catch(() => {
      if (serial.current !== mine) return;
      browserVoice(text, role, finish);
    });
  };

  useEffect(() => {
    const fill = () => window.speechSynthesis?.getVoices();
    fill();
    window.speechSynthesis?.addEventListener('voiceschanged', fill);
    return () => {
      window.speechSynthesis?.removeEventListener('voiceschanged', fill);
      serial.current += 1;
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const arrive = (nextId: string, sets: string[]) => {
    setObjectives((current) => [...new Set([...current, ...sets])]);
    const nextOutcome = adventureOutcome(adventure, nextId);
    if (nextOutcome) {
      setDone(nextOutcome.id);
      lock.current = false;
      setBusy(false);
      setSeconds(20);
      return;
    }
    const next = adventureNode(adventure, nextId);
    if (!next) {
      lock.current = false;
      setBusy(false);
      return;
    }
    setNodeId(next.id);
    setHeard((current) => (current.includes(next.id) ? current : [...current, next.id]));
    setHint(null);
    setTranscript(false);
    setSeconds(20);
    setChat((current) => [...current, { who: 'them', name: adventure.character.name, text: next.text, audioKey: next.audioKey }]);
    playKey(next.audioKey, next.text, 'helen', () => {
      lock.current = false;
      setBusy(false);
    });
  };

  const choose = (option: AdventureOption, fromTimer = false) => {
    if (lock.current || done || !node) return;
    lock.current = true;
    if (fromTimer) setTimeouts((count) => count + 1);
    setBusy(true);
    setTurns((current) => [...current, {
      nodeId: node.id,
      optionId: option.id,
      text: option.text,
      quality: option.quality,
      review: option.review,
    }]);
    setChat((current) => [...current, { who: 'you', name: 'You', text: option.text, audioKey: option.audioKey }]);
    playKey(option.audioKey, option.text, 'customer', () => arrive(option.next, option.sets ?? []));
  };

  const start = (nextMode: AdventureMode) => {
    const first = adventureNode(adventure, adventure.start);
    if (!first) return;
    setMode(nextMode);
    setNodeId(first.id);
    setDone(null);
    setTurns([]);
    setObjectives([]);
    setHeard([first.id]);
    setHintsUsed(0);
    setReplays(0);
    setTimeouts(0);
    setTranscript(false);
    setTranscriptUsed(false);
    setHint(null);
    setListenPick(null);
    setSeconds(20);
    setChat([{ who: 'them', name: adventure.character.name, text: first.text, audioKey: first.audioKey }]);
    lock.current = true;
    setBusy(true);
    playKey(first.audioKey, first.text, 'helen', () => {
      lock.current = false;
      setBusy(false);
    });
  };

  useEffect(() => {
    if (!initialMode || booted.current) return;
    booted.current = true;
    start(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (mode !== 'expert' || !node || busy || done) return undefined;
    let left = 20;
    setSeconds(20);
    const timer = window.setInterval(() => {
      left -= 1;
      setSeconds(left);
      if (left > 0) return;
      window.clearInterval(timer);
      const option = node.options.find((item) => item.id === node.timeoutOption);
      if (option) choose(option, true);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, node?.id, busy, done]);

  useEffect(() => {
    if (!outcome || finished.current) return;
    finished.current = true;
    const score = trainingScore(turns);
    onComplete?.({
      endingId: outcome.id,
      percent: score.percent,
      quizScore: score.quizScore,
      quizTotal: Math.max(1, score.quizTotal),
      missionAchieved: outcome.kind === 'accomplished',
    });
  }, [outcome, onComplete, turns]);

  const togglePause = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      setPaused(false);
      void audio.play().catch(() => setPaused(true));
      return;
    }
    audio.pause();
    setPaused(true);
  };

  const replayCurrent = () => {
    if (!node || lock.current) return;
    if (replayLimit !== null && replays >= replayLimit) return;
    setReplays((count) => count + 1);
    lock.current = true;
    setBusy(true);
    playKey(node.audioKey, node.text, 'helen', () => {
      lock.current = false;
      setBusy(false);
    });
  };

  const replayAll = () => {
    const lines = chatRef.current;
    if (!lines.length || replayingAll) return;
    setReplayingAll(true);
    let index = 0;
    const step = () => {
      const line = lines[index];
      if (!line) {
        setReplayingAll(false);
        return;
      }
      index += 1;
      playKey(line.audioKey, line.text, line.who === 'you' ? 'customer' : 'helen', step);
    };
    step();
  };

  const saveWord = (word: string, meaning: string, example: string) => {
    setSavedWords((current) => (current.includes(word) ? current : [...current, word]));
    void saveVocabularyWord({
      term: word,
      meaning,
      example,
      sourceType: 'lookup',
      lessonTitle: `${adventure.title} ${adventure.level}`,
      topic: adventure.title,
      level: adventure.level,
    }).then((saved) => {
      setSaveNote(saved.ok ? `Saved “${word}” to Vocabulary Builder.` : 'The word stays on this page.');
    });
  };

  const shareText = outcome
    ? `${adventure.title} (${adventure.level}, ${mode}): ${outcome.title}. ${turns.filter((turn) => turn.quality === 'optimal').length} of ${turns.length} replies were the most natural.`
    : '';

  if (!mode || (!node && !outcome)) {
    return (
      <div className="adventure">
        <BackButton onClick={onLeave} />
        <p className="mt-2 text-sm font-bold">{adventure.level} · {adventure.character.name}, {adventure.character.role}</p>
        <h1 className="text-xl font-bold">{adventure.title}</h1>
        <p className="mt-2">{adventure.briefing}</p>
        <ul className="mt-3 list-disc pl-5 text-sm">
          {adventure.objectives.map((item) => <li key={item.id}>{item.main ? 'Main goal: ' : ''}{item.text}</li>)}
        </ul>
        <div className="mt-3 flex flex-col gap-2">
          {MODES.map((item) => (
            <button key={item.id} type="button" onClick={() => start(item.id)} className="border-2 border-slate-900 bg-white px-3 py-2 text-left">
              <span className="block font-bold">{item.label}</span>
              <span className="block text-sm">{item.note}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (outcome && mode) {
    const natural = turns.filter((turn) => turn.quality === 'optimal').length;
    const score = trainingScore(turns);
    const listening = heard.map((id) => adventureNode(adventure, id)?.listening).find(Boolean) ?? null;
    const listenCorrect = Boolean(listening && listenPick === listening.answer);
    return (
      <div className="adventure">
        <BackButton onClick={onLeave} />
        <h1 className="mt-2 text-xl font-bold">{outcome.title}</h1>
        <div className="mt-3 flex justify-center">
          <Mascot id={resultMascotId(score.quizScore, score.quizTotal, score.percent)} size="md" />
        </div>
        <p className="mascot-encourage">{resultEncouragement(score.quizScore, score.quizTotal, score.percent)}</p>
        <p className="mt-2">{outcome.summary}</p>
        <p className="mt-3 text-lg font-bold">{natural} of {turns.length} replies were the most natural</p>
        <h2 className="mt-3 font-bold">Objectives</h2>
        <ul className="mt-1 list-disc pl-5">
          {adventure.objectives.map((item) => (
            <li key={item.id}>{objectives.includes(item.id) ? 'Done: ' : 'Still open: '}{item.text}</li>
          ))}
        </ul>
        <h2 className="mt-3 font-bold">Lines you can make more natural</h2>
        {turns.every((turn) => turn.quality === 'optimal') ? <p className="mt-1">Every reply was the most natural one.</p> : (
          <ol className="mt-1 list-decimal space-y-2 pl-5">
            {turns.filter((turn) => turn.quality !== 'optimal').map((turn) => {
              const spoken = adventureNode(adventure, turn.nodeId);
              const better = spoken?.options.find((option) => option.quality === 'optimal');
              return (
                <li key={turn.optionId}>
                  <p>You said: {turn.text}</p>
                  {better && <p>A more natural line: {better.text}</p>}
                  <p>{turn.review}</p>
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-3 text-sm">Aids: {hintsUsed} hint{hintsUsed === 1 ? '' : 's'}, {mode === 'training' ? 'transcript on' : transcriptUsed ? 'transcript opened' : 'transcript left hidden'}, {replays} replay{replays === 1 ? '' : 's'}, {timeouts} timed answer{timeouts === 1 ? '' : 's'}.</p>
        {listening && (
          <div className="mt-3">
            <h2 className="font-bold">Listening</h2>
            <p className="mt-1">{listening.prompt}</p>
            <div className="mt-2 flex flex-col gap-2">
              {listening.choices.map((choice) => (
                <button key={choice} type="button" disabled={listenPick !== null} onClick={() => setListenPick(choice)} className="border-2 border-slate-900 bg-white px-3 py-2 text-left text-sm">
                  {choice}
                </button>
              ))}
            </div>
            {listenPick && <p className="mt-2">{listenCorrect ? 'That matches what she said.' : `She said: ${listening.answer}.`} This score is separate from the conversation.</p>}
          </div>
        )}
        <h2 className="mt-3 font-bold">Key vocabulary</h2>
        <ul className="mt-1 space-y-2">
          {adventure.vocabulary.map((item) => (
            <li key={item.word} className="border-2 border-slate-900 bg-white p-2">
              <p><DefinedText text={item.word} /> — {item.meaning}</p>
              <p className="text-sm">{item.example}</p>
              <button type="button" onClick={() => saveWord(item.word, item.meaning, item.example)} className="mt-1 text-sm font-bold underline">
                {savedWords.includes(item.word) ? 'Saved on this page' : 'Save word'}
              </button>
            </li>
          ))}
        </ul>
        {saveNote && <p className="mt-2 text-sm" role="status">{saveNote}</p>}
        <h2 className="mt-3 font-bold">Useful expressions</h2>
        <ul className="mt-1 list-disc pl-5">{adventure.expressions.map((line) => <li key={line}>{line}</li>)}</ul>
        <button type="button" onClick={replayAll} disabled={replayingAll} className="mt-3 w-full border-2 border-slate-900 bg-white py-2 font-bold">
          {replayingAll ? 'Playing the conversation…' : 'Replay the conversation'}
        </button>
        <div className="mt-2 flex flex-col gap-2">
          <button
            type="button"
            className="w-full bg-blue-800 py-2 font-bold text-white"
            onClick={() => {
              const payload = { title: adventure.title, text: shareText, url: 'https://dailyenglishtest.es/situations' };
              if (typeof navigator.share === 'function') {
                void navigator.share(payload).catch(() => undefined);
              }
            }}
          >
            Share
          </button>
          <a className="block border-2 border-slate-900 bg-white py-2 text-center font-bold" href={`https://wa.me/?text=${encodeURIComponent(`${shareText} https://dailyenglishtest.es/situations`)}`}>WhatsApp</a>
          <a className="block border-2 border-slate-900 bg-white py-2 text-center font-bold" href={`mailto:?subject=${encodeURIComponent(adventure.title)}&body=${encodeURIComponent(`${shareText}\nhttps://dailyenglishtest.es/situations`)}`}>Email</a>
        </div>
        {onDrawAgain && (
          <button type="button" onClick={onDrawAgain} className="mt-3 w-full bg-blue-800 py-2 font-bold text-white">Draw another from this category</button>
        )}
        <button type="button" onClick={onLeave} className="mt-2 w-full border-2 border-slate-900 bg-white py-2 font-bold">All situations</button>
      </div>
    );
  }

  if (!node || !mode) return null;
  const themCount = chat.filter((line) => line.who === 'them').length;

  return (
    <div className="adventure">
      <BackButton onClick={() => { stop(); onLeave(); }} />
      <p className="mt-2 text-sm font-bold">{adventure.level} · {MODES.find((item) => item.id === mode)?.label} · Turn {themCount}</p>
      <p className="text-sm">Mission: {adventure.objectives.find((item) => item.main)?.text}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {adventure.objectives.map((item) => (
          <span key={item.id} className={objectives.includes(item.id) ? 'adventure-chip is-done' : 'adventure-chip'}>
            {objectives.includes(item.id) ? 'Done' : 'Open'} · {item.text}
          </span>
        ))}
      </div>
      <div className="adventure-scene mt-2">
        <img src={adventure.scene.image} alt={adventure.scene.alt} />
        <img className="adventure-portrait" src={adventure.character.portrait} alt="" />
      </div>
      <p className="mt-1 text-sm font-bold">{adventure.character.name}</p>
      {node.complication && <p className="text-sm">Something has changed: {node.complication}</p>}
      {showText ? <p className="mt-1"><DefinedText text={node.text} /></p> : <p className="mt-1 text-sm">Transcript hidden. She is speaking.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={togglePause} className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold">{paused ? 'Resume' : 'Pause'}</button>
        <button type="button" onClick={replayCurrent} disabled={busy || (replayLimit !== null && replays >= replayLimit)} className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold disabled:opacity-50">Replay</button>
        {mode === 'challenge' && !transcript && (
          <button type="button" onClick={() => { setTranscript(true); setTranscriptUsed(true); }} className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold">Show line</button>
        )}
        {mode === 'training' && (
          <button
            type="button"
            onClick={() => {
              setHintsUsed((count) => count + 1);
              setHint(openObjective ? `Still open: ${openObjective.text}` : 'The main steps are already covered. Close the visit clearly.');
            }}
            className="border-2 border-slate-900 bg-white px-3 py-1 text-sm font-bold"
          >
            Hint
          </button>
        )}
        {mode === 'expert' && <span className="adventure-chip">{seconds}s</span>}
      </div>
      {hint && mode === 'training' && <p className="mt-2 text-sm">{hint}</p>}
      <div className="mt-2 flex flex-col gap-2">
        {node.options.map((option) => (
          <button key={option.id} type="button" disabled={busy} onClick={() => choose(option)} className="border-2 border-slate-900 bg-white px-3 py-2 text-left disabled:opacity-60">
            {option.text}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setHistoryOpen((open) => !open)} className="mt-3 text-sm font-bold underline">
        {historyOpen ? 'Hide conversation' : 'Conversation'}
      </button>
      {historyOpen && (
        <ol className="adventure-chat mt-2">
          {chat.map((line, index) => (
            <li key={`${line.audioKey}-${index}`} className={line.who === 'you' ? 'adventure-you' : 'adventure-them'}>
              <span className="block text-xs font-bold">{line.name}</span>
              {line.text}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
