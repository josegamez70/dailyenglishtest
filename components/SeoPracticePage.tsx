import { useEffect, useMemo, useRef, useState } from 'react';
import { AnswerFeedback } from './AnswerFeedback';
import { seoPageBySlug, type SeoPage, type SeoSlug, type SeoWord } from '../data/seoPages';
import { shuffleChoices } from '../vhsChoices';
import { stashShareWords, type ShareMissDraft } from '../shareGuest';

function draftsFor(page: SeoPage, words: SeoWord[]): ShareMissDraft[] {
  return words.map((word) => ({
    term: word.term,
    meaning: `${word.meaning} (${word.spanish})`,
    example: word.example,
    sourceType: page.kind === 'reading' ? 'reading' : 'listening',
    lessonTitle: page.h1,
    topic: page.slug,
    level: page.level,
  }));
}

function setMeta(page: SeoPage) {
  document.title = page.title;
  document.documentElement.lang = 'es';
  const description = document.querySelector('meta[name="description"]');
  description?.setAttribute('content', page.description);
  const canonical = document.querySelector('link[rel="canonical"]');
  canonical?.setAttribute('href', `https://dailyenglishtest.es${page.path}`);
}

export function SeoPracticePage({ slug, signedIn }: { slug: SeoSlug; signedIn: boolean }) {
  const page = seoPageBySlug(slug);
  useEffect(() => {
    if (page) setMeta(page);
  }, [page]);
  if (!page) return null;
  return (
    <div className="seo-page">
      <SeoBody page={page} signedIn={signedIn} />
    </div>
  );
}

function SeoBody({ page, signedIn }: { page: SeoPage; signedIn: boolean }) {
  const [pickedWords, setPickedWords] = useState<string[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [saveNote, setSaveNote] = useState('');

  const saveWords = () => {
    const chosen = page.words.filter((word) => pickedWords.includes(word.term));
    const words = chosen.length ? chosen : page.words;
    stashShareWords(draftsFor(page, words));
    setSaveNote('Las palabras quedan guardadas en este navegador. Al crear la cuenta se añaden a tu vocabulario.');
  };

  return (
    <main className="seo-main">
      <p className="seo-kicker"><a href="/">Daily English Test</a> · Nivel {page.level}</p>
      <h1>{page.h1}</h1>
      <p className="seo-lead">{page.intro}</p>
      <p className="seo-note">Material de práctica de nivel {page.level}. No es un examen oficial ni un certificado.</p>

      {page.kind === 'listening' && <ListeningBlock page={page} />}
      {page.kind === 'reading' && <ReadingBlock page={page} />}
      {page.kind === 'vocab' && <p className="seo-lead">{page.overview}</p>}

      <QuestionBlock page={page} onScore={setScore} />

      <section className="seo-card">
        <h2>Vocabulario</h2>
        <p>Pulsa una palabra para marcarla. Puedes guardarla al crear una cuenta gratis.</p>
        <ul className="seo-words">
          {page.words.map((word) => (
            <li key={word.term}>
              <button
                type="button"
                className={`seo-word${pickedWords.includes(word.term) ? ' seo-word-on' : ''}`}
                aria-pressed={pickedWords.includes(word.term)}
                onClick={() => setPickedWords((current) => current.includes(word.term) ? current.filter((term) => term !== word.term) : [...current, word.term])}
              >
                <strong>{word.term}</strong>
                <span>{word.meaning}</span>
                <span>{word.spanish}</span>
              </button>
            </li>
          ))}
        </ul>
        {page.kind === 'vocab' && <Flashcards words={page.words} />}
        {!signedIn && (
          <button type="button" className="seo-btn" onClick={saveWords}>Guardar palabras al registrarme</button>
        )}
        {saveNote && <p className="seo-note" role="status">{saveNote}</p>}
      </section>

      {score != null && (
        <section className="seo-card seo-cta">
          <h2>Resultado: {score}/{page.questions.length}</h2>
          <p>Cuando quieras, puedes crear tu propio ejercicio. La práctica de esta página es gratuita.</p>
          <a className="seo-btn seo-btn-primary" href={signedIn ? '/' : '/#sign-in'}>Crea tu propio ejercicio gratis</a>
        </section>
      )}

      <section className="seo-card">
        <h2>Cómo practicar</h2>
        <ul>{page.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
      </section>

      <section className="seo-card">
        <h2>Preguntas frecuentes</h2>
        {page.faqs.map((faq) => (
          <details key={faq.question}>
            <summary>{faq.question}</summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </section>

      <nav className="seo-links" aria-label="Otras prácticas">
        <a href="/listening-b2">Listening B2</a>
        <a href="/reading-c1">Reading C1</a>
        <a href="/vocabulario-b2-entrevista">Vocabulario B2 para entrevista</a>
        <a href="/videoclub">VHS Video Club</a>
      </nav>

      <section className="seo-card seo-cta">
        <h2>Sigue practicando</h2>
        <a className="seo-btn seo-btn-primary" href={signedIn ? '/' : '/#sign-in'}>Crea tu propio ejercicio gratis</a>
      </section>
    </main>
  );
}

function ListeningBlock({ page }: { page: SeoPage }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [progress, setProgress] = useState(0);
  const [showText, setShowText] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const audio = new Audio(`/api/seo-listening-audio?slug=${page.slug}`);
    audio.preload = 'auto';
    audioRef.current = audio;
    const onTime = () => setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    const onEnd = () => setPlaying(false);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
      audio.removeAttribute('src');
    };
  }, [page.slug]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = rate;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    void audio.play().then(() => {
      setPlaying(true);
      setError('');
    }).catch(() => setError('No se pudo reproducir el audio. Pulsa otra vez.'));
  };

  return (
    <section className="seo-card">
      <h2>Listening</h2>
      <p>{page.overview}</p>
      <div className="seo-player">
        <button type="button" className="seo-btn seo-btn-primary" onClick={toggle}>{playing ? 'Pausa' : 'Reproducir'}</button>
        <button type="button" className="seo-btn" onClick={() => {
          const audio = audioRef.current;
          if (!audio) return;
          audio.currentTime = 0;
          setProgress(0);
        }}>Repetir</button>
        <button type="button" className="seo-btn" onClick={() => {
          const next = rate === 1 ? 0.9 : 1;
          setRate(next);
          if (audioRef.current) audioRef.current.playbackRate = next;
        }}>{rate === 1 ? '1x' : '0.9x'}</button>
      </div>
      <div className="seo-progress" aria-hidden="true"><span style={{ width: `${Math.round(progress * 100)}%` }} /></div>
      <button type="button" className="seo-btn" onClick={() => setShowText((value) => !value)}>{showText ? 'Ocultar transcripción' : 'Mostrar transcripción'}</button>
      {showText && <p className="seo-transcript">{page.transcript}</p>}
      {error && <p className="seo-note" role="status">{error}</p>}
    </section>
  );
}

function ReadingBlock({ page }: { page: SeoPage }) {
  return (
    <article className="seo-card seo-article">
      <p className="seo-kicker">Nivel {page.level} · {page.readingMinutes} min de lectura</p>
      {page.passage?.split(/(?<=\.)\s+(?=[A-Z])/).reduce<string[][]>((groups, sentence, index) => {
        const group = Math.floor(index / 4);
        groups[group] = [...(groups[group] ?? []), sentence];
        return groups;
      }, []).map((group) => <p key={group[0]}>{group.join(' ')}</p>)}
    </article>
  );
}

function QuestionBlock({ page, onScore }: { page: SeoPage; onScore: (score: number) => void }) {
  const prepared = useMemo(() => page.questions.map((question, index) => {
    const options = shuffleChoices(question.options, `${page.slug}-${index}`);
    return { ...question, options, answerText: question.options[question.answer] };
  }), [page]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const question = prepared[index];
  const checked = picked != null;
  const correct = picked === question.answerText;

  return (
    <section className="seo-card">
      <h2>Preguntas</h2>
      <p>Pregunta {index + 1} de {prepared.length}</p>
      <p className="seo-lead">{question.prompt}</p>
      <div className="seo-choices">
        {question.options.map((option, optionIndex) => (
          <button
            key={option}
            type="button"
            className={`seo-choice${picked === option ? ' seo-choice-on' : ''}`}
            disabled={checked}
            onClick={() => setPicked(option)}
          >
            {String.fromCharCode(65 + optionIndex)}. {option}
          </button>
        ))}
      </div>
      {checked && (
        <AnswerFeedback
          resetKey={`${page.slug}-${index}`}
          correct={correct}
          verdict={correct ? 'Correcto' : 'No es esa'}
          actionLabel={index + 1 >= prepared.length ? 'Ver resultado' : 'Siguiente'}
          onAction={() => {
            const nextScore = score + (correct ? 1 : 0);
            setScore(nextScore);
            if (index + 1 >= prepared.length) {
              onScore(nextScore);
              return;
            }
            setPicked(null);
            setIndex((current) => current + 1);
          }}
        >
          <p>{question.why}</p>
        </AnswerFeedback>
      )}
    </section>
  );
}

function Flashcards({ words }: { words: SeoWord[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const word = words[index];
  return (
    <div className="seo-flash-wrap">
      <h3>Flashcards</h3>
      <button type="button" className="seo-flash" onClick={() => setFlipped((value) => !value)}>
        {flipped ? (
          <span>
            <strong>{word.meaning}</strong>
            <span>{word.spanish}</span>
            <span>{word.example}</span>
          </span>
        ) : (
          <strong>{word.term}</strong>
        )}
      </button>
      <button type="button" className="seo-btn" onClick={() => {
        setFlipped(false);
        setIndex((current) => (current + 1) % words.length);
      }}>Siguiente tarjeta</button>
    </div>
  );
}
