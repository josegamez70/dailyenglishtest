import { useEffect, useMemo, useRef, useState } from 'react';
import { AnswerFeedback } from './AnswerFeedback';
import { DefinedText, DictionaryPopup } from './DefinedText';
import { VhsScene } from './VhsScenes';
import {
  dialogueText,
  gappedLine,
  tapesForLevel,
  type VhsLevel,
  type VhsTape,
  type VhsWord,
} from '../data/vhsTapes';
import {
  isEnUsLang,
  narrationVoice,
  speakersWithGender,
  voicesBySpeaker,
  type ListedVoice,
} from '../dialogue';
import { whenVoicesReady } from '../speechVoices';
import { useQuizQuestionAnchor } from '../scrollQuiz';
import { setVocabLessonContext, setVocabSignInHandler } from '../vocabulary';
import { saveVocabularyWord } from '../vocabularyStore';
import { stashShareWords, type ShareMissDraft } from '../shareGuest';
import { markVhsSeen, readVhsProgress, stampLabel, type VhsStamp } from '../vhsProgress';
import {
  VHS_SPEECH_RATE,
  cleanLookupWord,
  formatVhsClock,
  rewindMs,
  tapeDurationMs,
  turnIndexAt,
} from '../vhsPlayback';

type Act = 'shelf' | 'insert' | 'listen' | 'quiz' | 'grammar' | 'vocab';
type Filter = 'all' | VhsLevel;

const STEPS = ['1 Listening', '2 Quiz', '3 Grammar', '4 Vocab'];

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function stopSpeech() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* a missing voice engine should not break eject */
  }
}

function listedVoices(): ListedVoice[] {
  try {
    return (window.speechSynthesis?.getVoices() ?? []).map((voice) => ({
      name: voice.name,
      lang: voice.lang,
      voiceURI: voice.voiceURI,
      default: voice.default,
    }));
  } catch {
    return [];
  }
}

function sessionWords(tape: VhsTape, tapped: string[]): VhsWord[] {
  const known = new Set(tape.words.map((word) => word.term.toLowerCase()));
  const extra = tapped
    .map((term) => cleanLookupWord(term))
    .filter((term) => term && !known.has(term.toLowerCase()))
    .filter((term, index, list) => list.findIndex((item) => item.toLowerCase() === term.toLowerCase()) === index)
    .slice(0, 6)
    .map((term) => ({
      term,
      meaning: 'Palabra que miraste en la escena.',
      quote: tape.turns.find((turn) => turn.line.toLowerCase().includes(term.toLowerCase()))?.line ?? term,
      note: 'La tocaste en los subtítulos.',
    }));
  return [...tape.words, ...extra];
}

function draftsFor(tape: VhsTape, words: VhsWord[]): ShareMissDraft[] {
  return words.map((word) => ({
    term: word.term,
    meaning: word.meaning,
    example: word.quote,
    sourceType: 'listening',
    lessonTitle: tape.title,
    topic: 'Videoclub VHS',
    level: tape.level,
  }));
}

export function VideoclubPage({
  signedIn,
  onHome,
}: {
  signedIn: boolean;
  onHome?: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [stamps, setStamps] = useState<Record<string, VhsStamp>>(() => readVhsProgress());
  const [tape, setTape] = useState<VhsTape | null>(null);
  const [act, setAct] = useState<Act>('shelf');
  const [tapped, setTapped] = useState<string[]>([]);
  const [score, setScore] = useState(0);

  useEffect(() => {
    setVocabLessonContext({
      signedIn,
      sourceType: 'listening',
      lessonTitle: tape?.title ?? 'Videoclub VHS',
      topic: 'Videoclub VHS',
      level: tape?.level ?? '',
      story: tape ? dialogueText(tape) : '',
    });
    if (!signedIn) {
      setVocabSignInHandler(() => {
        window.location.assign('/#sign-in');
      });
    }
    return () => {
      stopSpeech();
      if (!signedIn) setVocabSignInHandler(null);
    };
  }, [signedIn, tape]);

  const shelf = tapesForLevel(filter);

  const openTape = (next: VhsTape) => {
    stopSpeech();
    setTape(next);
    setTapped([]);
    setScore(0);
    setAct(prefersReducedMotion() ? 'listen' : 'insert');
    window.scrollTo({ top: 0 });
  };

  const eject = () => {
    stopSpeech();
    setTape(null);
    setAct('shelf');
    setStamps(readVhsProgress());
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="vhs-page">
      <DictionaryPopup />
      {!signedIn && (
        <p className="vhs-note">
          <a href="/">Daily English Test</a>
          {' · '}
          <a href="/#sign-in">Entrar</a>
        </p>
      )}
      {act === 'shelf' && (
        <>
          <p className="vhs-kicker">Videoclub</p>
          <h1 className="vhs-title">Videoclub VHS</h1>
          <p className="vhs-lead">Elige una cinta. Escucha la escena en el televisor, luego el quiz, la gramática y las palabras.</p>
          {onHome && (
            <p className="vhs-note">
              <button type="button" className="vhs-btn" onClick={onHome}>Volver al inicio</button>
            </p>
          )}
          <div className="vhs-filters" role="group" aria-label="Nivel">
            {(['all', 'B1', 'B2', 'C1'] as const).map((level) => (
              <button
                key={level}
                type="button"
                className={`vhs-filter${filter === level ? ' vhs-filter-on' : ''}`}
                aria-pressed={filter === level}
                onClick={() => setFilter(level)}
              >
                {level === 'all' ? 'Todas' : level}
              </button>
            ))}
          </div>
          <div className="vhs-shelf">
            {shelf.map((item) => (
              <button key={item.id} type="button" className="vhs-sleeve" onClick={() => openTape(item)}>
                <span className="vhs-spine" style={{ background: item.accent }} />
                <span className="vhs-sleeve-body">
                  <h2>{item.title}</h2>
                  <p className="vhs-meta">{item.place} · {item.genre} · {item.year}</p>
                  <span className="vhs-badge">Nivel {item.level}</span>
                  {stamps[item.id] && <span className="vhs-stamp">{stampLabel(stamps[item.id])}</span>}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {tape && act !== 'shelf' && (
        <>
          <p className="vhs-kicker">{tape.title} · {tape.year}</p>
          <div className="vhs-steps" aria-label="Sesión">
            {STEPS.map((label, index) => {
              const current = act === 'insert' || act === 'listen' ? 0 : act === 'quiz' ? 1 : act === 'grammar' ? 2 : 3;
              return <span key={label} className={`vhs-step${current === index ? ' vhs-step-on' : ''}`}>{label}</span>;
            })}
          </div>
        </>
      )}

      {tape && act === 'insert' && (
        <InsertScene tape={tape} onDone={() => setAct('listen')} />
      )}

      {tape && act === 'listen' && (
        <ListenAct
          tape={tape}
          onTapWord={(word) => setTapped((current) => current.includes(word) ? current : [...current, word])}
          onQuiz={() => { stopSpeech(); setAct('quiz'); }}
          onEject={eject}
        />
      )}

      {tape && act === 'quiz' && (
        <ChoiceAct
          title="Act 2 · Quiz"
          items={tape.quiz.map((item) => ({
            prompt: item.prompt,
            options: item.options,
            answer: item.options[item.answer],
            why: item.why,
          }))}
          onDone={(points) => {
            setScore((current) => current + points);
            setAct('grammar');
          }}
        />
      )}

      {tape && act === 'grammar' && (
        <ChoiceAct
          title="Act 3 · Gramática de la escena"
          items={tape.grammar.map((item) => ({
            prompt: gappedLine(item),
            quote: item.line,
            options: item.options,
            answer: item.answer,
            why: item.why,
          }))}
          onDone={(points) => {
            setScore((current) => current + points);
            setAct('vocab');
          }}
        />
      )}

      {tape && act === 'vocab' && (
        <VocabAct
          tape={tape}
          signedIn={signedIn}
          words={sessionWords(tape, tapped)}
          priorScore={score}
          onSeen={(nextScore, total) => setStamps(markVhsSeen(tape.id, nextScore, total))}
          onShelf={eject}
        />
      )}
    </main>
  );
}

function InsertScene({ tape, onDone }: { tape: VhsTape; onDone: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), 1800);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="vhs-insert" onClick={onDone}>
      <div className="vhs-insert-stack">
        <div className="vhs-vcr-deck">
          <span className="vhs-slot-label">INSERT VHS</span>
          <span className="vhs-slot" aria-hidden="true" />
          <span className="vhs-cassette" aria-hidden="true">
            <span className="vhs-reel vhs-reel-left" />
            <span className="vhs-reel vhs-reel-right" />
            <span className="vhs-cassette-label">{tape.title}</span>
          </span>
        </div>
        <button type="button" className="vhs-skip" onClick={onDone}>Toca para saltar</button>
      </div>
    </div>
  );
}

function ListenAct({
  tape,
  onTapWord,
  onQuiz,
  onEject,
}: {
  tape: VhsTape;
  onTapWord: (word: string) => void;
  onQuiz: () => void;
  onEject: () => void;
}) {
  const total = useMemo(() => tapeDurationMs(tape.turns), [tape]);
  const [playing, setPlaying] = useState(false);
  const [subs, setSubs] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [turn, setTurn] = useState(0);
  const [osd, setOsd] = useState<'PLAY' | 'PAUSE' | 'REW'>('PLAY');
  const [osdBright, setOsdBright] = useState(true);
  const [staticBurst, setStaticBurst] = useState(!prefersReducedMotion());
  const playId = useRef(0);
  const elapsedRef = useRef(0);
  const playingRef = useRef(false);
  const osdTimer = useRef(0);

  const flashOsd = (mode: 'PLAY' | 'PAUSE' | 'REW') => {
    setOsd(mode);
    setOsdBright(true);
    window.clearTimeout(osdTimer.current);
    osdTimer.current = window.setTimeout(() => setOsdBright(false), 2500);
  };

  useEffect(() => {
    flashOsd('PLAY');
    const clearStatic = window.setTimeout(() => setStaticBurst(false), 450);
    return () => {
      window.clearTimeout(osdTimer.current);
      window.clearTimeout(clearStatic);
      playId.current += 1;
      playingRef.current = false;
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      const next = Math.min(total, elapsedRef.current + 250);
      elapsedRef.current = next;
      setElapsed(next);
      setTurn(turnIndexAt(tape.turns, next));
      if (next >= total) {
        playingRef.current = false;
        setPlaying(false);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [playing, tape, total]);

  const speakFrom = (index: number) => {
    const id = playId.current + 1;
    playId.current = id;
    stopSpeech();
    const speak = () => {
      if (playId.current !== id || !playingRef.current) return;
      const voices = listedVoices();
      const speakers = speakersWithGender(tape.turns.map((item) => ({
        speaker: item.speaker,
        line: item.line,
        gender: item.gender,
      })));
      const chosen = voicesBySpeaker(speakers, voices);
      tape.turns.slice(index).forEach((item, offset) => {
        const utterance = new SpeechSynthesisUtterance(item.line);
        utterance.lang = 'en-US';
        utterance.rate = VHS_SPEECH_RATE;
        const choice = chosen[item.speaker.toLowerCase()] ?? narrationVoice(voices);
        if (choice.pitch) utterance.pitch = choice.pitch;
        const live = window.speechSynthesis?.getVoices() ?? [];
        const match = live.find((voice) => voice.voiceURI === choice.voiceURI)
          || live.find((voice) => voice.name === choice.name && isEnUsLang(voice.lang || ''));
        if (match) utterance.voice = match;
        utterance.onstart = () => {
          if (playId.current !== id) return;
          setTurn(index + offset);
        };
        utterance.onerror = (event) => {
          if (event.error === 'interrupted' || event.error === 'canceled') return;
        };
        try {
          window.speechSynthesis?.speak(utterance);
        } catch {
          /* the clock still moves the subtitles */
        }
      });
    };
    if (!window.speechSynthesis) {
      speak();
      return;
    }
    void whenVoicesReady(window.speechSynthesis).then(speak).catch(() => speak());
  };

  const play = () => {
    if (elapsedRef.current >= total) {
      elapsedRef.current = 0;
      setElapsed(0);
      setTurn(0);
    }
    playingRef.current = true;
    setPlaying(true);
    flashOsd('PLAY');
    speakFrom(turnIndexAt(tape.turns, elapsedRef.current));
  };

  const pause = () => {
    playingRef.current = false;
    playId.current += 1;
    setPlaying(false);
    flashOsd('PAUSE');
    stopSpeech();
  };

  const rewind = () => {
    const next = rewindMs(elapsedRef.current);
    elapsedRef.current = next;
    setElapsed(next);
    const index = turnIndexAt(tape.turns, next);
    setTurn(index);
    flashOsd('REW');
    if (playingRef.current) speakFrom(index);
  };

  return (
    <section>
      <div className="vhs-tv">
        <div className={`vhs-screen${playing ? ' vhs-screen-play' : ''}`}>
          <VhsScene tapeId={tape.id} />
          <span className="vhs-scanlines" />
          <span className="vhs-vignette" />
          {staticBurst && <span className="vhs-static" />}
          <span className={`vhs-osd${osdBright ? '' : ' vhs-osd-soft'}`} aria-live="polite">
            {osd === 'PLAY' ? 'PLAY ▶' : osd === 'PAUSE' ? 'PAUSE ❚❚' : 'REW ◀◀'}
            <br />
            SP {formatVhsClock(elapsed)}
          </span>
        </div>
      </div>
      <div className="vhs-vcr">
        <div className="vhs-vcr-row">
          <button type="button" className="vhs-vcr-btn" onClick={rewind}>⏪ -5s</button>
          <button type="button" className="vhs-vcr-btn" onClick={playing ? pause : play}>{playing ? '⏸ PAUSE' : '▶ PLAY'}</button>
          <button type="button" className="vhs-vcr-btn" onClick={() => setSubs((value) => !value)}>{subs ? 'SUBS ON' : 'SUBS OFF'}</button>
          <button type="button" className="vhs-vcr-btn" onClick={onEject}>⏏ EJECT</button>
        </div>
        <div className="vhs-progress" aria-hidden="true">
          <span style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }} />
        </div>
        <p className="vhs-clock">{formatVhsClock(elapsed)} / {formatVhsClock(total)}</p>
      </div>
      {subs && (
        <div
          className="vhs-subs"
          onClick={(event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const word = target.closest('[data-lookup-word]')?.textContent ?? '';
            const clean = cleanLookupWord(word);
            if (clean) onTapWord(clean);
          }}
        >
          {tape.turns.map((item, index) => (
            <p key={`${item.speaker}-${index}`} className={`vhs-sub${index === turn ? ' vhs-sub-on' : ''}`}>
              <span className="vhs-speaker">{item.speaker}</span>
              <DefinedText text={item.line} />
            </p>
          ))}
        </div>
      )}
      <p className="vhs-note">Toca una palabra del subtítulo para verla y guardarla para el acto 4.</p>
      <p className="vhs-note">
        <button type="button" className="vhs-btn" onClick={onQuiz}>Pasar al Quiz →</button>
      </p>
    </section>
  );
}

function ChoiceAct({
  title,
  items,
  onDone,
}: {
  title: string;
  items: { prompt: string; quote?: string; options: string[]; answer: string; why: string }[];
  onDone: (score: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const anchor = useQuizQuestionAnchor<HTMLDivElement>();
  const item = items[index];
  const checked = picked != null;
  const correct = picked === item.answer;

  const next = () => {
    const points = score + (correct ? 1 : 0);
    if (index + 1 >= items.length) {
      onDone(points);
      return;
    }
    setScore(points);
    setPicked(null);
    anchor.scrollNext();
    setIndex((current) => current + 1);
  };

  return (
    <section className="vhs-card" ref={anchor.ref}>
      <h2 className="vhs-title">{title}</h2>
      <p className="vhs-meta">Pregunta {index + 1} de {items.length}</p>
      {item.quote && <p className="vhs-note">«{item.quote}»</p>}
      <p className="vhs-lead">{item.prompt}</p>
      <div className="vhs-choices">
        {item.options.map((option, optionIndex) => (
          <button
            key={option}
            type="button"
            className={`vhs-choice${picked === option ? ' vhs-choice-on' : ''}`}
            disabled={checked}
            onClick={() => setPicked(option)}
          >
            {String.fromCharCode(65 + optionIndex)}. {option}
          </button>
        ))}
      </div>
      {checked && (
        <AnswerFeedback
          resetKey={`${title}-${index}`}
          correct={correct}
          verdict={correct ? 'Correcto' : 'No es esa'}
          actionLabel={index + 1 >= items.length ? 'Continuar' : 'Siguiente'}
          onAction={next}
        >
          <p>{item.why}</p>
        </AnswerFeedback>
      )}
    </section>
  );
}

function VocabAct({
  tape,
  signedIn,
  words,
  priorScore,
  onSeen,
  onShelf,
}: {
  tape: VhsTape;
  signedIn: boolean;
  words: VhsWord[];
  priorScore: number;
  onSeen: (score: number, total: number) => void;
  onShelf: () => void;
}) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [builderScore, setBuilderScore] = useState(0);
  const [card, setCard] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saveNote, setSaveNote] = useState('');
  const [finished, setFinished] = useState(false);
  const anchor = useQuizQuestionAnchor<HTMLDivElement>();
  const item = tape.builder[step];
  const total = tape.quiz.length + tape.grammar.length + tape.builder.length;

  const finish = (points: number) => {
    const next = priorScore + points;
    onSeen(next, total);
    setFinished(true);
  };

  const saveAll = async () => {
    if (!signedIn) {
      stashShareWords(draftsFor(tape, words));
      setSaveNote('Las palabras quedan guardadas en este navegador. Entra para pasarlas a tu vocabulario.');
      return;
    }
    let saved = 0;
    for (const word of words) {
      const result = await saveVocabularyWord({
        term: word.term,
        meaning: word.meaning,
        example: word.quote,
        sourceType: 'listening',
        lessonTitle: tape.title,
        topic: 'Videoclub VHS',
        level: tape.level,
      });
      if (result.ok) saved += 1;
    }
    setSaveNote(saved ? `Guardadas ${saved} palabras en tu Vocabulario.` : 'No se pudieron guardar ahora. Puedes intentarlo otra vez.');
  };

  if (finished) {
    return (
      <section className="vhs-card">
        <h2 className="vhs-title">Cinta vista</h2>
        <p className="vhs-lead">{tape.title} queda marcada en la estantería.</p>
        {signedIn ? (
          <button type="button" className="vhs-btn" onClick={() => { void saveAll(); }}>Guardar palabras en mi Vocabulario</button>
        ) : (
          <div className="vhs-finale-actions">
            <p className="vhs-lead">Guarda estas palabras gratis en tu vocabulario.</p>
            <button
              type="button"
              className="vhs-btn vhs-btn-primary"
              onClick={() => {
                void saveAll().then(() => window.location.assign('/#sign-in'));
              }}
            >
              Crear cuenta gratis
            </button>
            <button type="button" className="vhs-btn" onClick={() => { void saveAll(); }}>Guardar en este navegador</button>
          </div>
        )}
        {saveNote && <p className="vhs-note" role="status">{saveNote}</p>}
        <p className="vhs-finale-actions">
          <button type="button" className="vhs-btn" onClick={onShelf}>Volver al Videoclub</button>
        </p>
      </section>
    );
  }

  if (step < tape.builder.length && item) {
    const checked = picked != null;
    const correct = picked === item.answer;
    return (
      <section className="vhs-card" ref={anchor.ref}>
        <h2 className="vhs-title">Act 4 · Word Builder</h2>
        <p className="vhs-meta">{step + 1} de {tape.builder.length}</p>
        <p className="vhs-lead">{item.prompt}</p>
        <div className="vhs-choices">
          {item.options.map((option) => (
            <button
              key={option}
              type="button"
              className={`vhs-choice${picked === option ? ' vhs-choice-on' : ''}`}
              disabled={checked}
              onClick={() => setPicked(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {checked && (
          <AnswerFeedback
            resetKey={`builder-${step}`}
            correct={correct}
            verdict={correct ? 'Correcto' : 'No es esa'}
            actionLabel={step + 1 >= tape.builder.length ? 'Ver flashcards' : 'Siguiente'}
            onAction={() => {
              const points = builderScore + (correct ? 1 : 0);
              setBuilderScore(points);
              if (step + 1 >= tape.builder.length) {
                setStep(tape.builder.length);
                return;
              }
              setPicked(null);
              anchor.scrollNext();
              setStep((current) => current + 1);
            }}
          >
            <p>La frase sale de la escena de {tape.title}.</p>
          </AnswerFeedback>
        )}
      </section>
    );
  }

  const flash = words[card] ?? words[0];
  return (
    <section className="vhs-card">
      <h2 className="vhs-title">Flashcards</h2>
      <p className="vhs-meta">{card + 1} de {words.length}</p>
      <button type="button" className="vhs-flash vhs-choice" onClick={() => setFlipped((value) => !value)}>
        {flipped ? (
          <span>
            <strong>{flash.meaning}</strong>
            <span className="vhs-note">{flash.note}</span>
          </span>
        ) : (
          <span>
            <strong>{flash.term}</strong>
            <span className="vhs-note">«{flash.quote}»</span>
          </span>
        )}
      </button>
      <p className="vhs-note">Toca la tarjeta para girarla.</p>
      <button
        type="button"
        className="vhs-btn"
        onClick={() => {
          if (card + 1 >= words.length) {
            finish(builderScore);
            return;
          }
          setFlipped(false);
          setCard((current) => current + 1);
        }}
      >
        {card + 1 >= words.length ? 'Terminar la cinta' : 'Siguiente tarjeta'}
      </button>
    </section>
  );
}