import React, { useEffect, useState } from 'react';
import { firstContactCopy } from '../firstContactCopy';
import { HELP_LANG_KEY, readHelpLang, type HelpLang } from '../helpContent';
import type { UiLocale } from '../locale';
import { SignInBox } from './SignInBox';
import { Mascot } from './Mascot';

const TRUSTPILOT_URL = 'https://www.trustpilot.com/review/dailyenglishtest.es';

const reviewCopy: Record<HelpLang | 'it', string> = {
  en: 'Used Daily English Test? Leave us a review on Trustpilot',
  es: '¿Has usado Daily English Test? Déjanos tu opinión en Trustpilot',
  it: 'Hai usato Daily English Test? Lasciaci la tua opinione su Trustpilot',
};

function ReviewLink({ locale = 'es' }: { locale?: UiLocale }) {
  const [lang, setLang] = useState<HelpLang | 'it'>('en');
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(HELP_LANG_KEY);
    } catch {
      stored = null;
    }
    setLang(locale === 'it' ? 'it' : readHelpLang(window.location.search, stored));
    const root = document.documentElement;
    const sync = () => setDark(root.classList.contains('editorial-dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [locale]);
  return (
    <p className="mt-6 text-center">
      <a
        href={TRUSTPILOT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex flex-col items-center gap-3 text-sm font-semibold leading-relaxed text-slate-600 hover:text-blue-800 dark:text-slate-300 dark:hover:text-blue-300"
      >
        <span className="underline decoration-slate-400 underline-offset-2">{locale === 'it' ? reviewCopy.it : reviewCopy[lang]}</span>
        <img
          src={dark ? '/trustpilot-logo-white.svg' : '/trustpilot-logo-black.svg'}
          alt="Trustpilot"
          width={1133}
          height={278}
          className="h-5 w-auto"
        />
      </a>
    </p>
  );
}

const points = [
  {
    title: 'Listen. Learn. Improve.',
    text: 'Build your listening skills with natural-sounding audio for every lesson.',
    icon: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 overflow-visible" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <g className="landing-phones">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 13.25v-1.5a8 8 0 0 1 16 0v1.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 19.25a1.75 1.75 0 0 0 1.75 1.75H6a1.75 1.75 0 0 0 1.75-1.75v-3.5A1.75 1.75 0 0 0 6 14H3.5A1.75 1.75 0 0 0 3 15.25v4Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 19.25a1.75 1.75 0 0 1-1.75 1.75H18a1.75 1.75 0 0 1-1.75-1.75v-3.5A1.75 1.75 0 0 1 18 14h2.5A1.75 1.75 0 0 1 21 15.25v4Z" />
          <path className="landing-wave landing-wave-a" strokeLinecap="round" d="M9.1 9.35a3.3 3.3 0 0 1 5.8 0" />
          <path className="landing-wave landing-wave-b" strokeLinecap="round" d="M7.7 7.55a5.4 5.4 0 0 1 8.6 0" />
        </g>
      </svg>
    ),
  },
  {
    title: 'Grammar Practice',
    text: 'Fill in the blanks, phrasal verbs and sentence order. Levels B1 to C1.',
    icon: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 overflow-visible" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <g className="landing-grammar">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.2 4.8 19.2 9.8 8.2 20.8H3.2v-5L14.2 4.8Z" />
          <path strokeLinecap="round" d="M12.2 6.8 17.2 11.8" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.2 20.8 5.4 18.6" />
        </g>
        <path className="landing-grammar-mark" strokeLinecap="round" strokeLinejoin="round" d="m9.1 13.1 1.3 1.3 2.7-2.9" />
      </svg>
    ),
  },
  {
    title: 'Test your reading comprehension',
    text: 'Read a short story made for your level, then answer the questions.',
    icon: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 overflow-visible" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <g className="landing-book-left">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.04A8.97 8.97 0 0 0 6 3.75c-1.05 0-2.06.18-3 .51v14.25A8.99 8.99 0 0 1 6 18a8.97 8.97 0 0 1 6 2.29V6.04Z" />
          <path strokeLinecap="round" d="M6.2 8.2h3.1M6.2 11.1h3.1" />
        </g>
        <g className="landing-book-right">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.04A8.97 8.97 0 0 1 18 3.75c1.05 0 2.06.18 3 .51v14.25A8.99 8.99 0 0 0 18 18a8.97 8.97 0 0 0-6 2.29V6.04Z" />
          <path strokeLinecap="round" d="M14.7 8.2h3.1M14.7 11.1h3.1" />
        </g>
      </svg>
    ),
  },
  {
    title: 'Discover Words Instantly',
    text: 'Tap any word to discover its meaning as you read, with the popup dictionary.',
    icon: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 overflow-visible" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <g className="landing-rays">
          <path strokeLinecap="round" d="M12 2.25V4.5m5.834.166-1.591 1.591M20.25 10.5H18M7.757 14.743l-1.59 1.59M6 10.5H3.75m4.007-4.243-1.59-1.59" />
        </g>
        <g className="landing-pointer">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.042 21.672 13.684 16.6m0 0-2.51 2.225.569-9.47 5.227 7.917-3.286-.672" />
        </g>
      </svg>
    ),
  },
];

const motionCss = `
.landing-book-left,
.landing-book-right,
.landing-phones,
.landing-pointer,
.landing-grammar {
  transform-box: fill-box;
}
.landing-book-left {
  transform-origin: right center;
  animation: landing-book-left 2.8s ease-in-out infinite;
}
.landing-book-right {
  transform-origin: left center;
  animation: landing-book-right 2.8s ease-in-out infinite;
}
.landing-phones {
  transform-origin: center;
  animation: landing-phones 2.6s ease-in-out 0.45s infinite;
}
.landing-wave {
  opacity: 0.9;
}
.landing-wave-a { animation: landing-wave 2.6s ease-in-out 0.45s infinite; }
.landing-wave-b { animation: landing-wave 2.6s ease-in-out 0.7s infinite; }
.landing-pointer {
  transform-origin: 20% 15%;
  animation: landing-pointer 2.4s ease-in-out 0.9s infinite;
}
.landing-rays {
  opacity: 0.85;
  animation: landing-rays 2.4s ease-in-out 0.9s infinite;
}
.landing-grammar {
  transform-origin: 70% 80%;
  animation: landing-grammar 2.7s ease-in-out 1.2s infinite;
}
.landing-grammar-mark {
  opacity: 0.85;
  animation: landing-grammar-mark 2.7s ease-in-out 1.2s infinite;
}
@keyframes landing-book-left {
  0%, 100% { transform: perspective(140px) rotateY(0deg); }
  50% { transform: perspective(140px) rotateY(14deg); }
}
@keyframes landing-book-right {
  0%, 100% { transform: perspective(140px) rotateY(0deg); }
  50% { transform: perspective(140px) rotateY(-14deg); }
}
@keyframes landing-phones {
  0%, 100% { transform: translateY(0) scale(1); }
  35% { transform: translateY(-2px) scale(1.045); }
  55% { transform: translateY(0) scale(1); }
  78% { transform: translateY(-1px) scale(1.02); }
}
@keyframes landing-wave {
  0%, 100% { opacity: 0.28; }
  50% { opacity: 1; }
}
@keyframes landing-pointer {
  0%, 100% { transform: translate(0, 0); }
  42% { transform: translate(1.5px, 2.5px); }
  58% { transform: translate(0, 0); }
}
@keyframes landing-rays {
  0%, 32% { opacity: 0.2; }
  48% { opacity: 1; }
  68%, 100% { opacity: 0.35; }
}
@keyframes landing-grammar {
  0%, 100% { transform: rotate(0deg); }
  45% { transform: rotate(-7deg); }
}
@keyframes landing-grammar-mark {
  0%, 35% { opacity: 0.2; }
  55% { opacity: 1; }
  80%, 100% { opacity: 0.35; }
}
@media (prefers-reduced-motion: reduce) {
  .landing-book-left,
  .landing-book-right,
  .landing-phones,
  .landing-wave,
  .landing-pointer,
  .landing-rays,
  .landing-grammar,
  .landing-grammar-mark {
    animation: none;
  }
}
`;

export function Landing({ locale = 'es' }: { locale?: UiLocale }) {
  const copy = firstContactCopy(locale);
  useEffect(() => {
    if (window.location.hash === '#sign-in') focusSignIn();
  }, []);
  useEffect(() => {
    if (locale !== 'it') return undefined;
    const previous = document.documentElement.lang;
    document.documentElement.lang = 'it';
    return () => {
      document.documentElement.lang = previous || 'en';
    };
  }, [locale]);
  return (
    <main className="landing-page w-full">
      <style>{motionCss}</style>
      <section className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-grid">
          <img
            src="/logo-det-512.webp"
            alt="Daily English Test"
            width={512}
            height={512}
            decoding="async"
            className="landing-hero-logo"
          />
          <div className="landing-hero-copy">
            <h1 id="landing-hero-title" className="landing-hero-title">
              Practice <span className="landing-hero-accent">English</span> every day
            </h1>
            <p className="landing-hero-levels">B1 · B2 · C1</p>
            <p className="landing-hero-lead">
              Daily English Test is for B1, B2, and C1 learners. Practise reading, listening, and grammar for exams at those levels. It is not an official exam board, and it does not guarantee a higher score.
            </p>
          </div>
          <div className="landing-hero-mascot">
            <Mascot id="cassie-saludo" size="lg" loading="eager" className="landing-hero-cassie" alt={locale === 'it' ? copy.cassieAlt : undefined} />
          </div>
        </div>
        <div className="landing-hero-cta">
          <SignInBox
            locale={locale}
            hint={copy.home.hint}
            submitLabel={copy.home.submit}
            placeholder={copy.home.placeholder}
          />
        </div>
        <div className="landing-hero-bar" aria-hidden="true">
          <span />
          <span />
        </div>
      </section>

      <div className="landing-hero-secondary">
        <p className="mt-4 text-center">
          <a href={locale === 'it' ? '/it/videoclub' : '/videoclub'} className="inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-slate-900 px-4 py-2 text-base font-bold text-slate-900 dark:border-slate-100 dark:text-slate-50">VHS Video Club</a>
        </p>
        <p className="mt-3 text-center">
          <a href="/academy-sign-in" className="inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-slate-900 px-4 py-2 text-base font-bold text-slate-900 dark:border-slate-100 dark:text-slate-50">Academy owners</a>
        </p>
        <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-300">Teachers and academy owners sign in here. Learners stay on their own account.</p>
      </div>

      <figure className="mt-2">
        <h2 className="text-xl font-bold text-[#172033] dark:text-white">A learner practising</h2>
        <p className="mt-1 text-base text-slate-600 dark:text-slate-300">A private recording of someone using a lesson. This is not a promised result.</p>
        <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-xl bg-slate-900">
          <iframe
            className="absolute inset-0 h-full w-full"
            src="https://www.youtube-nocookie.com/embed/_QfArUKqmfA"
            title="A learner practising on Daily English Test"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </figure>

      <section className="mt-8">
        <p className="text-center text-sm text-slate-600 dark:text-slate-300">
          <a className="font-semibold underline" href="/learn">For learners</a>
          <span aria-hidden="true"> · </span>
          <a className="font-semibold underline" href="/help">How academies work</a>
        </p>
        <figure className="mt-6">
          <h2 className="text-xl font-bold text-[#172033] dark:text-white">For academies</h2>
          <p className="mt-1 text-base text-slate-600 dark:text-slate-300">How an academy can use Daily English Test with its students. This video does not show a payment screen.</p>
          <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-xl bg-slate-900">
            <iframe
              className="absolute inset-0 h-full w-full"
              src="https://www.youtube-nocookie.com/embed/20noYW9d_vU"
              title="Daily English Test for academies"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </figure>
      </section>

      <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        {points.map((point) => (
          <li
            key={point.title}
            className="rounded-2xl border border-slate-300 bg-white p-6 text-left dark:border-slate-400/30 dark:bg-[#22304a] sm:p-7"
          >
            <div className="text-blue-700 dark:text-blue-300">{point.icon}</div>
            <h2 className="mt-3 text-lg font-bold text-[#172033] dark:text-white">{point.title}</h2>
            <p className="mt-1.5 text-base leading-relaxed text-slate-600 dark:text-slate-300">{point.text}</p>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
        Questions about an academy? Contact us at <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a>
      </p>
      <p className="mx-auto mt-3 max-w-lg text-center text-base leading-relaxed text-slate-500 dark:text-slate-300">
        Daily English Test is free for now. You do not enter a card. It is not an official exam, and it does not guarantee a result. Task packs group a reading, a listening, and a grammar exercise. My progress can download a PDF of your results. Vocabulary keeps the words you save, as flashcards or a quiz.
      </p>
      <ReviewLink locale={locale} />
    </main>
  );
}

export function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-live="polite">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-blue-700 dark:border-slate-600 dark:border-t-blue-300" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function focusSignIn() {
  const form = document.getElementById('sign-in');
  form?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.setTimeout(() => document.getElementById('sign-in-email')?.focus(), 350);
}
