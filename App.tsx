import React, { useState, useEffect, useCallback, useRef, useSyncExternalStore, lazy, Suspense } from 'react';
import type { QuizQuestion, ConfigOptions, PracticeType, AppView, VocabularyItem } from './types';
import { LEVELS, QUESTION_COUNTS, lessonBandName, resolveTopic, TOPICS, WILDCARD_TOPIC, WORD_COUNTS } from './constants';
import { isAndroidUserAgent } from './device';
import { scoreFeedback } from './lessonUtils';
import {
  isEnUsLang,
  narrationVoice,
  parseDialogue,
  resumeTurnIndex,
  speakersWithGender,
  speechLines,
  pickDialogueSpeakers,
  voicesBySpeaker,
  type ContentFormat,
  type DialogueTurn,
  type ListedVoice,
  type SpeakerVoice,
} from './dialogue';
import { slowerPlaybackRate, whenVoicesReady } from './speechVoices';
import { withStoryReview } from './quizSession';
import { resumeWordIndex, textFromWordIndex } from './speechPosition';
import { generateStoryAndQuiz, listeningSlowAudio, loadCustomTopicAllowance, refreshListeningAudio, savedListeningAudio, taskListeningAudio } from './services/geminiService';
import { FREE_LESSON_LIMIT, getSupabase, planStatusText, signOut, useAccount } from './auth';
import { captureSignupSource } from './signupSource';
import { saveSignupSource } from './signupSourceSave';
import { saveStashedShareWords } from './shareGuestSave';
import { FreeLimitNotice } from './components/FreeLimitNotice';
import { freeAccountBlocked } from './freeLessons';
import { isAppReturnPath, isTaskPacksPath, returnPathAfterSignIn, returnPathname, storedReturnTarget, taskPackIdFromPath } from './returnPath';
import { homeHref, isItalianPath, isLocalizedGuestPath, persistVisitLocale, stripLocalePrefix, type UiLocale } from './locale';
import { firstContactCopy } from './firstContactCopy';
import { applyLocaleHead } from './localeHead';
import { seoSlugFromPath } from './data/seoPages';
import { AppShell, type ShellItem } from './components/AppShell';
import { BackButton } from './components/BackButton';
import type { ThemeChoice } from './themeChoice';
import { formatSoundClock, SoundPlayButton, SoundWave } from './components/SoundBox';
import { RetroLegendsPanel } from './components/RetroLegends';
import { RetroWindow } from './components/RetroWindow';
import { PixelArt } from './components/PixelArt';
import { LegendsShot } from './components/LegendsShot';
import { ChallengeShot } from './components/ChallengeShot';
import { SelectorShot } from './components/SelectorShot';
import { MailShot } from './components/MailShot';
import { recordScoredLesson } from './legendsRecord';
import { setRetroActive, useRetroTheme } from './retroTheme';
import { playEffect, primeAudio } from './effects';
import { addExercise } from './badges';
import { loadBadgeStats } from './badgeStats';
import { publishBadgeProgress } from './badgeToast';
import { LevelUnlockDialog } from './components/LevelUnlockNotice';
import { ExerciseComplete } from './components/ExerciseComplete';
import { ConfigMascot, Mascot } from './components/Mascot';
import { DialogueLines } from './components/DialogueLines';
import { configMascotId, resultEncouragement, resultMascotId } from './mascot';
import { NotFound, PageFallback } from './components/NotFound';
import { buildShareLink, shareIdFromPath } from './shareChallenge';
import { SpanishWhy, answerStatus } from './components/SpanishWhy';
import { AnswerFeedback } from './components/AnswerFeedback';
import { useQuizQuestionAnchor } from './scrollQuiz';
import { presentOptions } from './grammarSet';
import { QuizErrorBoundary, QuizScreen } from './components/QuizErrorBoundary';
import { WelcomeGuide } from './components/WelcomeGuide';
import { applyDocumentTheme, isDarkTheme, migrateThemeValue, readExplicitTheme, readThemeBoot, rememberThemeChoice } from './themeChoice';
import { TasksPreview } from './components/TasksPreview';
import { cefrToLessonLevel, normalizeCefr, type CefrLevel } from './progressStats';
import { lookupAcademyName } from './academy';
import { ACADEMY_INVITE_DISMISSED_KEY, ACADEMY_INVITE_KEY, clearStoredAcademyInvite, inviteBannerText, isAcademyRoute, normalizeInviteCode, resumeInvitePath } from './academyStats';
import { parseSavedGrammarLesson, type GrammarLaunch } from './savedLessonMeta';
import { listTestResults, rememberLessonResult, saveLesson, saveTestResult, updateProfileSettings, type SavedLessonRow } from './studyStore';
import { levelsOpenedBy } from './levelProgress';
import { publishLevelUnlocks } from './levelUnlock';
import { LEVEL_UNLOCKS_ENABLED } from './levelUnlocks';
import { markTaskDone, type TaskSlot } from './taskStore';
import { sentenceWith, setVocabLessonContext, setVocabSignInHandler, matchedSavedTerms, savedMatchKeys, termKey } from './vocabulary';
import { getVocabularyState, loadVocabulary, removeVocabularyWord, saveVocabularyWord, subscribeVocabulary } from './vocabularyStore';
import type { GrammarPiece, PracticePiece } from './tasks';
import { SignInBox } from './components/SignInBox';
import { helpPageFromPath } from './helpContent';
import { learnerHelpPageFromPath } from './learnerHelp';
import { SiteFooter, legalPageFromPath } from './components/LegalPages';
import { AuthLoading, Landing, focusSignIn } from './components/Landing';
import { DailyChallengeGuestLanding, SituationsGuestLanding, TaskPacksGuestLanding, VideoclubGuestLanding } from './components/GuestLandings';
import { UsernameGate } from './components/UsernameGate';
import { LevelGate } from './components/LevelGate';
import { ExpiredPilotNotice, PilotAdminPage, PilotRedeemPage } from './components/PilotPages';
import Configurator from './components/Configurator';
import { DefinedText, DictionaryPopup } from './components/DefinedText';
import { KeyVocabularyList } from './components/KeyVocabularyList';
import { VocabularyPreview } from './components/VocabularyPreview';
import Loader from './components/Loader';
import CheckCircleIcon from './components/icons/CheckCircleIcon';
import XCircleIcon from './components/icons/XCircleIcon';
import UKFlagIcon from './components/icons/UKFlagIcon';
import VocabularyModal from './components/VocabularyModal';

const RETURN_PATH_KEY = 'appReturnPath';

const ProfilePage = lazy(() => import('./components/ProfilePage').then((mod) => ({ default: mod.ProfilePage })));
const SharePage = lazy(() => import('./components/SharePage').then((mod) => ({ default: mod.SharePage })));
const ProgressPage = lazy(() => import('./components/ProgressPage').then((mod) => ({ default: mod.ProgressPage })));
const ScoreboardPage = lazy(() => import('./components/ScoreboardPage').then((mod) => ({ default: mod.ScoreboardPage })));
const SavedLessonsPage = lazy(() => import('./components/SavedLessonsPage').then((mod) => ({ default: mod.SavedLessonsPage })));
const AcademyPage = lazy(() => import('./components/AcademyPage').then((mod) => ({ default: mod.AcademyPage })));
const JoinAcademyPage = lazy(() => import('./components/JoinAcademyPage').then((mod) => ({ default: mod.JoinAcademyPage })));
const AcademyEntryPage = lazy(() => import('./components/AcademyEntryPage').then((mod) => ({ default: mod.AcademyEntryPage })));
const HelpPage = lazy(() => import('./components/HelpPage').then((mod) => ({ default: mod.HelpPage })));
const LegalDocument = lazy(() => import('./components/LegalPages').then((mod) => ({ default: mod.LegalDocument })));
const VocabularyPage = lazy(() => import('./components/VocabularyPage').then((mod) => ({ default: mod.VocabularyPage })));
const SituationsPage = lazy(() => import('./components/SituationsPrototype').then((mod) => ({ default: mod.SituationsPage })));
const GrammarPage = lazy(() => import('./components/GrammarPage').then((mod) => ({ default: mod.GrammarPage })));
const DailyChallengePage = lazy(() => import('./components/DailyChallengePage').then((mod) => ({ default: mod.DailyChallengePage })));
const TasksPage = lazy(() => import('./components/TasksPage').then((mod) => ({ default: mod.TasksPage })));
const VideoclubPage = lazy(() => import('./components/VideoclubPage').then((mod) => ({ default: mod.VideoclubPage })));
const SeoPracticePage = lazy(() => import('./components/SeoPracticePage').then((mod) => ({ default: mod.SeoPracticePage })));

function isKnownPath(path: string): boolean {
  const clean = path.replace(/\/+$/, '') || '/';
  if (isItalianPath(clean)) {
    const app = stripLocalePrefix(clean);
    return app === '/' || app === '/daily-challenge' || app === '/situations' || app === '/videoclub' || app === '/legal' || app === '/privacy' || app === '/terms' || isTaskPacksPath(clean);
  }
  if (clean === '/' || clean.startsWith('/s/')) return true;
  return [
    '/grammar', '/saved', '/vocabulary', '/progress', '/profile', '/academy', '/join',
    '/tasks', '/task-packs', '/scoreboard', '/retro-legends', '/situations', '/daily-challenge', '/videoclub',
    '/listening-b2', '/reading-c1', '/vocabulario-b2-entrevista',
    '/learn', '/help', '/legal', '/privacy', '/terms', '/share', '/academy-sign-in', '/pilot', '/admin/pilots',
  ].includes(clean) || isTaskPacksPath(clean);
}

function nextDialogueSpeakers() {
  let previous: string[] = [];
  try {
    const saved = JSON.parse(localStorage.getItem('dialogueNamePair') || '[]');
    if (Array.isArray(saved)) previous = saved.map((name) => String(name));
  } catch {
    previous = [];
  }
  const speakers = pickDialogueSpeakers(previous);
  try {
    localStorage.setItem('dialogueNamePair', JSON.stringify(speakers.map((speaker) => speaker.name)));
  } catch {
    /* ignore blocked storage */
  }
  return speakers;
}

function speechTiming(rate: number) {
  return {
    msPerWord: rate <= 0.6 ? 415 : rate < 1.1 ? 300 : 150,
    sentencePause: rate <= 0.6 ? 800 : 400,
    commaPause: rate <= 0.6 ? 200 : 100,
  };
}

function estimateSpeechMs(text: string, rate: number): number {
  const words = text.split(/\s+/).filter(Boolean);
  const timing = speechTiming(rate);
  let total = 0;
  for (const word of words) {
    total += timing.msPerWord;
    const last = word.slice(-1);
    if (/[.!?]$/.test(last)) total += timing.sentencePause;
    else if (/[,:;]$/.test(last)) total += timing.commaPause;
  }
  return Math.max(total, 1000);
}

function listedVoices(live: SpeechSynthesisVoice[]): ListedVoice[] {
  return live.map((voice) => ({
    name: voice.name,
    lang: voice.lang,
    voiceURI: voice.voiceURI,
    default: voice.default,
  }));
}

function assignEnUsVoice(
  utterance: SpeechSynthesisUtterance,
  live: SpeechSynthesisVoice[],
  choice: SpeakerVoice | undefined,
) {
  utterance.lang = 'en-US';
  if (choice?.pitch) utterance.pitch = choice.pitch;
  if (!choice?.name && !choice?.voiceURI) return;
  const match = (choice.voiceURI && live.find((voice) => voice.voiceURI === choice.voiceURI))
    || live.find((voice) => voice.name === choice.name && isEnUsLang(voice.lang || ''));
  if (!match || !isEnUsLang(match.lang || '')) return;
  utterance.voice = match;
}

function readSpeechVoices(): Promise<SpeechSynthesisVoice[]> {
  try {
    return whenVoicesReady(window.speechSynthesis);
  } catch {
    return Promise.resolve([]);
  }
}

function welcomeSeen(userId: string | null): boolean {
  if (!userId) return true;
  try {
    return localStorage.getItem(`welcome-seen:${userId}`) === '1';
  } catch {
    return false;
  }
}

function rememberWelcome(userId: string | null) {
  if (!userId) return;
  try {
    localStorage.setItem(`welcome-seen:${userId}`, '1');
  } catch { /* ignore */ }
  const supabase = getSupabase();
  if (supabase) void supabase.from('profiles').update({ welcome_seen: true }).eq('id', userId);
}

const App: React.FC = () => {
  captureSignupSource();
  const account = useAccount();
  useEffect(() => {
    if (!account.signedIn || !account.profileLoaded) return;
    void saveSignupSource();
    void saveStashedShareWords();
  }, [account.signedIn, account.profileLoaded]);
  const [view, setView] = useState<AppView>('config');
  const [signInOpen, setSignInOpen] = useState(false);
  const [signInPrompt, setSignInPrompt] = useState(false);
  const [practiceType, setPracticeType] = useState<PracticeType>('reading');
  const [contentFormat, setContentFormat] = useState<ContentFormat>('text');
  const [dialogueTurns, setDialogueTurns] = useState<DialogueTurn[]>([]);
  const [config, setConfig] = useState<ConfigOptions>({
    level: LEVELS[0].value,
    topic: WILDCARD_TOPIC,
    wordCount: WORD_COUNTS[0].value,
    questionCount: QUESTION_COUNTS[0].value,
  });
  const [story, setStory] = useState<string>('');
  const [vocabOpen, setVocabOpen] = useState(false);
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [vocabulary, setVocabulary] = useState<VocabularyItem[]>([]);
  const [storyTopic, setStoryTopic] = useState<{ label: string; surprise: boolean } | null>(null);
  const [userAnswers, setUserAnswers] = useState<string[]>([]);
  const [finishing, setFinishing] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const quizQuestion = useQuizQuestionAnchor();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [loadingStartedAt, setLoadingStartedAt] = useState<number | null>(null);
  const [loadingEstimate, setLoadingEstimate] = useState(20);
  const [loadingNote, setLoadingNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paywall, setPaywall] = useState(false);
  const [pilotExpired, setPilotExpired] = useState(false);
  const [isVocabularyModalOpen, setIsVocabularyModalOpen] = useState(false);
  const themeLock = useRef(false);
  const [resultCelebrate, setResultCelebrate] = useState(false);
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(() => readThemeBoot());
  setRetroActive(themeChoice === 'retro95');
  const retro = useRetroTheme();
  const [path, setPath] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/');
  const routePath = stripLocalePrefix(path);
  const [uiLocale, setUiLocale] = useState<UiLocale>(() => persistVisitLocale(
    window.location.pathname,
    window.location.search,
  ));
  const [returnPlace, setReturnPlace] = useState<'home' | 'saved' | 'packs'>('home');
  const [grammarActive, setGrammarActive] = useState(false);
  const [grammarResetNonce, setGrammarResetNonce] = useState(0);
  const [grammarLaunch, setGrammarLaunch] = useState<GrammarLaunch | null>(null);
  const [grammarTaskPackId, setGrammarTaskPackId] = useState<string | null>(null);
  const [vocabTask, setVocabTask] = useState<{ packId: string; mode: 'flashcards' | 'quiz' } | null>(null);
  const [taskSession, setTaskSession] = useState<{
    packId: string;
    slot: TaskSlot;
    level: string;
    levelLabel: string;
    format: ContentFormat;
    title: string;
  } | null>(null);
  const grammarLaunchToken = useRef(0);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  useEffect(() => {
    setVocabOpen(false);
  }, [story]);
  const [currentWordIndex, setCurrentWordIndex] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number | null>(null);
  const [activeTurn, setActiveTurn] = useState<number | null>(null);
  const [storyReviewOpen, setStoryReviewOpen] = useState(false);
  const [customTopicText, setCustomTopicText] = useState('');
  const [customTopicsLeft, setCustomTopicsLeft] = useState<number | null>(null);
  useEffect(() => {
    setCustomTopicText('');
  }, []);
  useEffect(() => {
    if (!account.signedIn || view !== 'config') return;
    let cancelled = false;
    void loadCustomTopicAllowance().then((allowance) => {
      if (!cancelled) setCustomTopicsLeft(allowance ? allowance.remaining : null);
    });
    return () => { cancelled = true; };
  }, [account.signedIn, view]);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const stoppedByUserRef = useRef(false);
  const highlightTimerRef = useRef<number | null>(null);
  const firstBoundaryHeardRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const progressTimerRef = useRef<number | null>(null);
  const playbackStartRef = useRef(0);
  const durationMsRef = useRef(0);
  const boundaryFallbackTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const playIdRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const pausedRef = useRef(false);
  const pauseModeRef = useRef<'native' | 'restart' | null>(null);
  const rateRef = useRef(1);
  const speedRef = useRef(1);
  const lessonAudioUrlRef = useRef<string | null>(null);
  const lessonBankIdRef = useRef<string | null>(null);
  const quizStartedAtRef = useRef<number | null>(null);
  const quizSecondsRef = useRef<number | null>(null);
  const shareResultRef = useRef<{ correct: number; total: number; seconds: number | null } | null>(null);
  const lessonSavedIdRef = useRef<string | null>(null);
  const listeningSaveRef = useRef<Promise<string | null>>(Promise.resolve(null));
  const rememberListeningSave = (pending: Promise<{ ok: boolean; id?: string }>) => {
    const run = pending.then((saved) => (saved.ok && saved.id ? saved.id : null)).catch(() => null);
    listeningSaveRef.current = run;
    void run.then((id) => {
      if (id && listeningSaveRef.current === run) lessonSavedIdRef.current = id;
    });
  };
  const lessonTaskPackIdRef = useRef<string | null>(null);
  const lessonSlowUrlRef = useRef<string | null>(null);
  const lessonVoicePairRef = useRef<number | null>(null);
  const playModeRef = useRef<'normal' | 'slow'>('normal');
  const [slowPreparing, setSlowPreparing] = useState(false);
  /** Bank, saved, and task-pack listening must play Azure audio. Browser speech is only the last resort. */
  const lessonAzureOnlyRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const levelAppliedRef = useRef(false);
  const [wordToast, setWordToast] = useState<string | null>(null);
  const [welcomeHidden, setWelcomeHidden] = useState(false);
  const welcomeStartRef = useRef(false);

  useEffect(() => {
    setVocabOpen(false);
  }, [story]);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const darkOn = isDarkTheme(themeChoice, window.matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    if (import.meta.env.DEV && (path.startsWith('/legends-preview') || path.startsWith('/challenge-preview') || path.startsWith('/vocabulary-preview') || path.startsWith('/selector-preview'))) return;
    const dark = isDarkTheme(themeChoice, window.matchMedia('(prefers-color-scheme: dark)').matches);
    applyDocumentTheme(themeChoice, dark);
    setRetroActive(themeChoice === 'retro95');
    try {
      localStorage.setItem('theme', themeChoice);
    } catch {
      /* ignore blocked storage */
    }
  }, [themeChoice]);

  useEffect(() => {
    if (themeChoice !== 'system') return undefined;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => applyDocumentTheme('system', query.matches);
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [themeChoice]);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname.replace(/\/+$/, '') || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    setUiLocale(persistVisitLocale(path, window.location.search));
    if (isLocalizedGuestPath(path) || isItalianPath(path)) {
      applyLocaleHead(isItalianPath(path) ? 'it' : 'es', path);
    }
  }, [path]);

  useEffect(() => {
    if (!account.ready) return;
    if (!account.signedIn) {
      if (isAppReturnPath(path)) {
        try { sessionStorage.setItem(RETURN_PATH_KEY, storedReturnTarget(window.location)); } catch { /* ignore */ }
      }
      return;
    }
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(RETURN_PATH_KEY);
      sessionStorage.removeItem(RETURN_PATH_KEY);
    } catch {
      return;
    }
    const next = returnPathAfterSignIn(stored, `${path}${window.location.search}${window.location.hash}`);
    if (!next) return;
    window.history.replaceState({}, '', next);
    setPath(returnPathname(next));
  }, [account.ready, account.signedIn, path]);

  useEffect(() => {
    if (!import.meta.env.DEV || path !== '/listen-preview') return;
    setPracticeType('listening');
    setContentFormat('text');
    setStory('Anna walks to the market every morning and buys fresh bread for her family.');
    setDialogueTurns([]);
    setStoryTopic({ label: 'Daily Life', surprise: false });
    setConfig((current) => ({ ...current, level: 'beginner' }));
    setView('story');
    setTaskSession({
      packId: '11111111-1111-4111-8111-111111111111',
      slot: 'listening',
      level: 'beginner',
      levelLabel: 'Beginner',
      format: 'text',
      title: 'Daily Life',
    });
    lessonBankIdRef.current = null;
    lessonSavedIdRef.current = null;
    listeningSaveRef.current = Promise.resolve(null);
    lessonTaskPackIdRef.current = '11111111-1111-4111-8111-111111111111';
    lessonSlowUrlRef.current = null;
    lessonVoicePairRef.current = null;
    playModeRef.current = 'normal';
    lessonAzureOnlyRef.current = true;
    rememberAudio(null);
  }, [path]);

  const leftLesson = useRef(false);
  useEffect(() => {
    if (routePath !== '/') {
      leftLesson.current = true;
      return;
    }
    if (!leftLesson.current) return;
    leftLesson.current = false;
    setCustomTopicText('');
  }, [path, routePath]);

  const invitePrompted = useRef(false);
  const [inviteName, setInviteName] = useState<string | null>(null);
  useEffect(() => {
    let code = '';
    try {
      const fromUrl = normalizeInviteCode(new URLSearchParams(window.location.search).get('code') || '');
      if (fromUrl) localStorage.setItem(ACADEMY_INVITE_KEY, fromUrl);
      code = fromUrl || normalizeInviteCode(localStorage.getItem(ACADEMY_INVITE_KEY) || '');
    } catch {
      /* ignore blocked storage */
    }
    if (!code || !account.signedIn) {
      setInviteName(null);
      return undefined;
    }
    let ignore = false;
    lookupAcademyName(code).then((result) => {
      if (ignore) return;
      setInviteName(result.name);
      if (!result.missing && !result.name && isAcademyRoute(path)) {
        try { clearStoredAcademyInvite(localStorage); } catch { /* ignore blocked storage */ }
      }
    }).catch(() => {
      if (!ignore) setInviteName(null);
    });
    return () => { ignore = true; };
  }, [path, account.signedIn]);

  useEffect(() => {
    if (invitePrompted.current || !account.ready || !account.signedIn || !account.academyChecked) return;
    let code = '';
    let dismissed = '';
    try {
      code = normalizeInviteCode(localStorage.getItem(ACADEMY_INVITE_KEY) || '');
      dismissed = localStorage.getItem(ACADEMY_INVITE_DISMISSED_KEY) || '';
    } catch {
      return;
    }
    if (path === '/join' && code) {
      const current = normalizeInviteCode(new URLSearchParams(window.location.search).get('code') || '');
      if (current !== code) window.history.replaceState({}, '', `/join?code=${code}`);
    }
    const next = resumeInvitePath({
      signedIn: true,
      academyRole: account.academyRole,
      plan: account.plan,
      path,
      code,
      dismissed,
    });
    if (!next) return;
    invitePrompted.current = true;
    window.history.replaceState({}, '', next);
    setPath('/join');
  }, [account.ready, account.signedIn, account.academyChecked, account.academyRole, account.plan, path]);

  useEffect(() => {
    speedRef.current = account.speed;
  }, [account.speed]);

  const pickTheme = (next: ThemeChoice) => {
    themeLock.current = true;
    rememberThemeChoice(next);
    setThemeChoice(next);
    if (!account.userId) return;
    void updateProfileSettings(account.userId, { theme: next });
  };

  useEffect(() => {
    if (themeLock.current || !account.userId || readExplicitTheme()) return;
    // The profile column default is system, and Retro 95 was written for people
    // who had not chosen. A saved Light choice is Editorial. A saved Dark choice
    // is the Editorial dark skin.
    const saved = migrateThemeValue(account.theme);
    if (account.theme === 'light' && saved === 'editorial') {
      rememberThemeChoice('editorial');
      setThemeChoice('editorial');
      return;
    }
    if (account.theme === 'dark' && saved === 'dark') {
      rememberThemeChoice('dark');
      setThemeChoice('dark');
    }
  }, [account.theme, account.userId]);

  useEffect(() => {
    if (!account.defaultLevel || levelAppliedRef.current) return;
    levelAppliedRef.current = true;
    setConfig((current) => ({ ...current, level: cefrToLessonLevel(account.defaultLevel || 'B1') }));
  }, [account.defaultLevel]);

  useEffect(() => {
    try {
      window.speechSynthesis.getVoices();
      const prime = () => window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener('voiceschanged', prime);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', prime);
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    return () => {
      stoppedByUserRef.current = true;
      playIdRef.current += 1;
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
      } catch { /* ignore */ }
      if (highlightTimerRef.current) clearInterval(highlightTimerRef.current);
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      if (boundaryFallbackTimerRef.current) clearTimeout(boundaryFallbackTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  const getLetter = (idx: number) => String.fromCharCode(65 + idx);

  const handleCancelGenerate = () => {
    abortRef.current?.abort();
    setIsLoading(false);
    setQuizLoading(false);
    setLoadingStartedAt(null);
    setLoadingNote(null);
    setError(null);
    setPaywall(false);
    setPilotExpired(false);
    setView('config');
  };

  const handleGenerate = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    const chosen = resolveTopic(config.topic);
    const customTopic = customTopicText.replace(/\s+/g, ' ').trim().slice(0, 80);
    const levelLabel = lessonBandName(config.level);
    const speakers = contentFormat === 'dialogue' ? nextDialogueSpeakers() : undefined;
    const requestConfig: ConfigOptions = {
      level: levelLabel,
      topic: customTopic || (practiceType === 'listening' ? config.topic : chosen.label),
      wordCount: config.wordCount,
      questionCount: config.questionCount,
      practiceType,
      format: contentFormat,
      speakers,
      customTopic,
      playbackSpeed: speedRef.current,
    };

    if (!account.ready) return;
    if (!account.signedIn) {
      setError(null);
      focusSignIn();
      return;
    }
    if (freeAccountBlocked({
      plan: account.plan,
      lessonsLeft: account.lessonsLeft,
      academyRole: account.academyRole,
    })) {
      setError(null);
      setPaywall(true);
      return;
    }

    setTaskSession(null);
    setGrammarTaskPackId(null);
    setIsLoading(true);
    setQuizLoading(false);
    setError(null);
    setPaywall(false);
    setPilotExpired(false);
    setSignInOpen(false);
    setSignInPrompt(false);
    setLoadingNote(
      contentFormat === 'dialogue'
        ? 'Preparing your dialogue…'
        : practiceType === 'listening'
          ? 'Preparing your listening…'
          : 'Preparing your text…',
    );
    setLoadingStartedAt(Date.now());
    setLoadingEstimate(12);
    lessonBankIdRef.current = null;
    lessonSavedIdRef.current = null;
    listeningSaveRef.current = Promise.resolve(null);
    shareResultRef.current = null;
    lessonTaskPackIdRef.current = null;
    lessonSlowUrlRef.current = null;
    lessonVoicePairRef.current = null;
    playModeRef.current = 'normal';
    lessonAzureOnlyRef.current = false;
    rememberAudio(null);
    let storyShown = false;

    try {
      const result = await generateStoryAndQuiz(requestConfig, {
        signal: controller.signal,
        onStory: (draft) => {
          if (controller.signal.aborted) return;
          storyShown = true;
          setStory(draft.story);
          setDialogueTurns(contentFormat === 'dialogue' ? draft.dialogue : []);
          setVocabulary(draft.vocabulary);
          lessonBankIdRef.current = draft.bankId ?? null;
          lessonAzureOnlyRef.current = Boolean(draft.bankId);
          lessonSlowUrlRef.current = draft.audioSlowUrl ?? null;
          lessonVoicePairRef.current = typeof draft.voicePair === 'number' ? draft.voicePair : null;
          rememberAudio(draft.audioUrl ?? null);
          const readyQuiz = draft.banked && draft.quiz?.length ? draft.quiz : null;
          setQuiz(readyQuiz ?? []);
          setUserAnswers(readyQuiz ? new Array(readyQuiz.length).fill('') : []);
          setStoryTopic({
            label: draft.resolvedTopic || customTopic || chosen.label,
            surprise: customTopic ? false : chosen.surprise,
          });
          setCurrentQuestionIndex(0);
          setShowTranscript(false);
          setIsLoading(false);
          setLoadingStartedAt(null);
          setLoadingNote(null);
          setQuizLoading(!readyQuiz);
          setCustomTopicText('');
          setReturnPlace('home');
          setView('story');
          if (typeof draft.lessonsUsed === 'number') account.noteLessonsUsed(draft.lessonsUsed);
          void account.refreshProfile(undefined, true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      });
      if (controller.signal.aborted) return;
      if (!result.quiz.length) throw new Error('The quiz was empty. Please try again.');

      setStory(result.story);
      setDialogueTurns(contentFormat === 'dialogue' ? result.dialogue : []);
      setQuiz(result.quiz);
      setVocabulary(result.vocabulary);
      lessonBankIdRef.current = result.bankId ?? null;
      lessonAzureOnlyRef.current = Boolean(result.bankId);
      lessonSlowUrlRef.current = result.audioSlowUrl ?? lessonSlowUrlRef.current;
      if (typeof result.voicePair === 'number') lessonVoicePairRef.current = result.voicePair;
      rememberAudio(result.audioUrl ?? null);
      setUserAnswers(new Array(result.quiz.length).fill(''));
      setCurrentQuestionIndex(0);
      setQuizLoading(false);
      const title = result.resolvedTopic || customTopic || chosen.label;
      const pendingSave = saveLesson({
        story: result.story,
        quiz: result.quiz,
        vocabulary: result.vocabulary,
        dialogue: result.dialogue,
        level: config.level,
        levelLabel: levelLabel,
        topic: title,
        title,
        mode: practiceType,
        format: contentFormat,
        wordCount: config.wordCount,
        ...(result.bankId ? { bankId: result.bankId } : {}),
        ...(typeof result.voicePair === 'number' ? { voicePair: result.voicePair } : {}),
      }, title);
      if (practiceType === 'listening') rememberListeningSave(pendingSave);
      else void pendingSave.catch(() => undefined);
    } catch (err) {
      setQuizLoading(false);
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        setView('config');
        return;
      }
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      const failure = err instanceof Error ? (err as { code?: string }).code : undefined;
      if (failure === 'custom_topic_limit') setCustomTopicsLeft(0);
      setPaywall(failure === 'free_limit');
      setPilotExpired(failure === 'pilot_expired');
      if (!storyShown) setView('config');
    } finally {
      setIsLoading(false);
      setLoadingStartedAt(null);
      setLoadingNote(null);
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  useEffect(() => {
    if (!welcomeStartRef.current) return;
    if (!account.ready || !account.signedIn) return;
    const wantedLevel = cefrToLessonLevel(account.defaultLevel || config.level);
    if (practiceType !== 'reading' || contentFormat !== 'text' || config.topic !== 'daily life' || config.level !== wantedLevel) return;
    welcomeStartRef.current = false;
    void handleGenerate();
  }, [practiceType, contentFormat, config.level, config.topic, config.wordCount, config.questionCount, account.ready, account.signedIn, account.defaultLevel]);

  const handleAnswerSelect = (answer: string) => {
    if (userAnswers[currentQuestionIndex]) return;
    const right = answer === quiz[currentQuestionIndex]?.correctAnswer;
    primeAudio();
    playEffect(right ? 'correct' : 'wrong', retro);
    const newAnswers = [...userAnswers];
    newAnswers[currentQuestionIndex] = answer;
    setUserAnswers(newAnswers);
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < quiz.length - 1) {
      quizQuestion.scrollNext();
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      return;
    }
    if (finishing) return;
    primeAudio();
    stopSpeaking();
    quizSecondsRef.current = quizStartedAtRef.current == null
      ? null
      : Math.max(0, Math.round((Date.now() - quizStartedAtRef.current) / 1000));
    const score = quiz.reduce((acc, question, index) => acc + (question.correctAnswer === userAnswers[index] ? 1 : 0), 0);
    const finishedShare = { correct: score, total: quiz.length, seconds: quizSecondsRef.current };
    shareResultRef.current = finishedShare;
    void (lessonSavedIdRef.current ? Promise.resolve(lessonSavedIdRef.current) : listeningSaveRef.current).then((id) => {
      if (id && shareResultRef.current === finishedShare) void rememberLessonResult(id, finishedShare);
    });
    const wrongAnswers = quiz.flatMap((question, index) => {
      const userAnswer = userAnswers[index] || '';
      if (userAnswer === question.correctAnswer) return [];
      return [{ question: question.question, userAnswer, correctAnswer: question.correctAnswer }];
    });
    setFinishing(true);
    const session = taskSession;
    const finishedMode = session?.slot === 'listening' ? 'listening' : practiceType === 'listening' ? 'listening' : 'reading';
    const finishedLevel = session?.levelLabel || (LEVELS.find((level) => level.value === config.level)?.label ?? config.level);
    const priorResults = listTestResults().catch(() => null);
    void loadBadgeStats().then((before) => {
      publishBadgeProgress(before, addExercise(before, finishedMode, new Date(), { score, total: quiz.length }));
    }).catch(() => undefined).finally(() => {
    void saveTestResult({
      level: finishedLevel,
      topic: session?.title || (storyTopic?.label ?? config.topic),
      title: session?.title || (storyTopic?.label ?? config.topic),
      score,
      total: quiz.length,
      mode: finishedMode,
      wrongAnswers,
    }).then((saved) => {
      if (!saved.ok) return;
      void priorResults.then((listed) => {
        if (!listed || !LEVEL_UNLOCKS_ENABLED) return;
        publishLevelUnlocks(levelsOpenedBy(listed.rows, { level: finishedLevel, score, total: quiz.length, mode: finishedMode }));
      });
      if (finishedMode !== 'reading' && finishedMode !== 'listening' && finishedMode !== 'grammar') return;
      void recordScoredLesson(
        finishedMode,
        quiz.map((question) => `${question.question}\n${question.correctAnswer}`),
        score,
        quiz.length,
      );
    }).catch(() => undefined).finally(() => {
      if (session && (session.slot === 'reading' || session.slot === 'listening')) {
        const pendingSave = saveLesson({
          story,
          quiz,
          vocabulary,
          dialogue: dialogueTurns,
          level: session.level,
          levelLabel: session.levelLabel,
          topic: session.title,
          title: session.title,
          mode: session.slot,
          format: session.format,
          task: true,
          ...(session.slot === 'listening' && lessonBankIdRef.current ? { bankId: lessonBankIdRef.current } : {}),
          ...(session.slot === 'listening' && typeof lessonVoicePairRef.current === 'number' ? { voicePair: lessonVoicePairRef.current } : {}),
        });
        if (session.slot === 'listening') rememberListeningSave(pendingSave);
        else void pendingSave.catch(() => undefined);
        void markTaskDone(session.packId, session.slot);
      }
      const next = withStoryReview(
        { questionIndex: currentQuestionIndex, answers: userAnswers, reviewOpen: storyReviewOpen },
        false
      );
      setCurrentQuestionIndex(next.questionIndex);
      setUserAnswers(next.answers);
      setStoryReviewOpen(next.reviewOpen);
      setFinishing(false);
      setResultCelebrate(true);
      setView('results');
    });
    });
  };

  const rememberAudio = (url: string | null) => {
    const next = url && url.trim() ? url.trim() : null;
    if (lessonAudioUrlRef.current === next) return;
    lessonAudioUrlRef.current = next;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
  };

  const stopSpeaking = useCallback(() => {
    stoppedByUserRef.current = true;
    pausedRef.current = false;
    pauseModeRef.current = null;
    playIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      try { audioRef.current.currentTime = 0; } catch { /* ignore */ }
    }
    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.cancel();
    } catch { /* ignore */ }
    if (highlightTimerRef.current) {
      clearInterval(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    if (boundaryFallbackTimerRef.current) {
      clearTimeout(boundaryFallbackTimerRef.current);
      boundaryFallbackTimerRef.current = null;
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setCurrentWordIndex(null);
    setActiveTurn(null);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setDurationMs(0);
    durationMsRef.current = 0;
    setPlaybackRate(null);
    setError(null);
    utteranceRef.current = null;
    setTimeout(() => { stoppedByUserRef.current = false; }, 120);
  }, []);

  const runProgressClock = useCallback(() => {
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    progressTimerRef.current = window.setInterval(() => {
      if (pausedRef.current) return;
      const elapsed = Date.now() - playbackStartRef.current;
      const next = Math.min(durationMsRef.current, Math.max(0, elapsed));
      elapsedMsRef.current = next;
      setElapsedMs(next);
    }, 200);
  }, []);

  const startQuiz = () => {
    setStoryReviewOpen(false);
    setFinishing(false);
    setCurrentQuestionIndex(0);
    quizStartedAtRef.current = Date.now();
    setView('quiz');
    stopSpeaking();
  };

  const resetApp = () => {
    setResultCelebrate(false);
    setTaskSession(null);
    setGrammarTaskPackId(null);
    setView('config');
    setCustomTopicText('');
    setStory('');
    setDialogueTurns([]);
    setQuiz([]);
    setVocabulary([]);
    setStoryTopic(null);
    setUserAnswers([]);
    setCurrentQuestionIndex(0);
    setStoryReviewOpen(false);
    setError(null);
    setIsVocabularyModalOpen(false);
    setShowTranscript(false);
    setCurrentWordIndex(null);
    lessonBankIdRef.current = null;
    lessonSavedIdRef.current = null;
    listeningSaveRef.current = Promise.resolve(null);
    shareResultRef.current = null;
    lessonTaskPackIdRef.current = null;
    lessonSlowUrlRef.current = null;
    lessonVoicePairRef.current = null;
    playModeRef.current = 'normal';
    lessonAzureOnlyRef.current = false;
    rememberAudio(null);
    stopSpeaking();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const playSpeak = useCallback((rate: number = 1, options?: { text?: string; keepClock?: boolean; fromTurn?: number }) => {
    const spoken = (options?.text ?? story).trim();
    if (!story || !spoken) return;
    const playId = ++playIdRef.current;
    const keepClock = Boolean(options?.keepClock);
    setError(null);
    stoppedByUserRef.current = false;
    pausedRef.current = false;
    pauseModeRef.current = null;
    setIsPaused(false);
    rateRef.current = rate;

    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.cancel();
    } catch { /* ignore */ }
    if (highlightTimerRef.current) {
      clearInterval(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    if (boundaryFallbackTimerRef.current) {
      clearTimeout(boundaryFallbackTimerRef.current);
      boundaryFallbackTimerRef.current = null;
    }
    const storedUrl = playModeRef.current === 'slow' ? lessonSlowUrlRef.current : lessonAudioUrlRef.current;
    const bankLesson = lessonAzureOnlyRef.current;
    if (bankLesson && !storedUrl) {
      const bankId = lessonBankIdRef.current;
      const savedId = lessonSavedIdRef.current;
      const taskPackId = lessonTaskPackIdRef.current;
      const slow = playModeRef.current === 'slow';
      const load = taskPackId
        ? taskListeningAudio({ packId: taskPackId, speed: speedRef.current, slow })
        : bankId
          ? (slow
            ? listeningSlowAudio({ speed: speedRef.current, bankId, format: contentFormat, story, dialogue: dialogueTurns, voicePair: lessonVoicePairRef.current })
            : refreshListeningAudio(bankId))
          : savedId
            ? (slow
              ? listeningSlowAudio({ speed: speedRef.current, savedLessonId: savedId, format: contentFormat, story, dialogue: dialogueTurns, voicePair: lessonVoicePairRef.current })
              : savedListeningAudio(savedId, undefined, speedRef.current))
            : Promise.resolve(null);
      void load.then((url) => {
        if (playId !== playIdRef.current) return;
        if (!url) {
          if (taskPackId || (savedId && !bankId)) {
            lessonAzureOnlyRef.current = false;
            console.log(JSON.stringify({ listening: 'browser_tts', reason: 'azure_unavailable', saved: Boolean(savedId), task: Boolean(taskPackId) }));
            playSpeak(rate, options);
            return;
          }
          console.log(JSON.stringify({ listening: 'bank_audio_missing', bankId }));
          setError('The audio could not be opened. Please try again.');
          return;
        }
        if (slow) lessonSlowUrlRef.current = url;
        else lessonAudioUrlRef.current = url;
        playSpeak(rate, keepClock ? { keepClock: true } : undefined);
      }).catch(() => {
        if (playId !== playIdRef.current) return;
        if (taskPackId || (savedId && !bankId)) {
          lessonAzureOnlyRef.current = false;
          console.log(JSON.stringify({ listening: 'browser_tts', reason: 'azure_unavailable', saved: Boolean(savedId), task: Boolean(taskPackId) }));
          playSpeak(rate, options);
          return;
        }
        console.log(JSON.stringify({ listening: 'bank_audio_missing', bankId }));
        setError('The audio could not be opened. Please try again.');
      });
      return;
    }
    if (storedUrl && (options?.text == null || bankLesson)) {
      let audio = audioRef.current;
      if (!audio) {
        audio = new Audio();
        audio.preload = 'auto';
        audioRef.current = audio;
      }
      if (audio.src !== storedUrl) audio.src = storedUrl;
      rateRef.current = 1;
      audio.playbackRate = 1;
      if (!keepClock) {
        try { audio.currentTime = 0; } catch { /* metadata may not be loaded yet */ }
        elapsedMsRef.current = 0;
        setElapsedMs(0);
        setDurationMs(0);
        durationMsRef.current = 0;
      }
      const applyTimes = () => {
        if (playId !== playIdRef.current || pausedRef.current) return;
        const duration = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0;
        if (duration > 0) {
          durationMsRef.current = duration;
          setDurationMs(duration);
        }
        const elapsed = Math.min(duration || Number.MAX_SAFE_INTEGER, Math.round(audio.currentTime * 1000));
        elapsedMsRef.current = elapsed;
        setElapsedMs(elapsed);
      };
      audio.onloadedmetadata = applyTimes;
      audio.ontimeupdate = applyTimes;
      audio.onended = () => {
        if (playId !== playIdRef.current) return;
        pausedRef.current = false;
        pauseModeRef.current = null;
        setIsSpeaking(false);
        setIsPaused(false);
        setCurrentWordIndex(null);
        setPlaybackRate(null);
        if (Number.isFinite(audio.duration)) {
          const end = Math.round(audio.duration * 1000);
          durationMsRef.current = end;
          elapsedMsRef.current = end;
          setDurationMs(end);
          setElapsedMs(end);
        }
      };
      let refreshedBankAudio = false;
      audio.onerror = () => {
        if (playId !== playIdRef.current || pausedRef.current) return;
        const bankId = lessonAzureOnlyRef.current ? lessonBankIdRef.current : null;
        const taskPackId = lessonAzureOnlyRef.current ? lessonTaskPackIdRef.current : null;
        const savedId = lessonAzureOnlyRef.current && !bankId && !taskPackId ? lessonSavedIdRef.current : null;
        if ((bankId || savedId || taskPackId) && !refreshedBankAudio) {
          refreshedBankAudio = true;
          const refresh = taskPackId
            ? taskListeningAudio({ packId: taskPackId, speed: speedRef.current, slow: playModeRef.current === 'slow' })
            : playModeRef.current === 'slow'
            ? listeningSlowAudio({
              speed: speedRef.current,
              bankId,
              savedLessonId: savedId,
              format: contentFormat,
              story,
              dialogue: dialogueTurns,
              voicePair: lessonVoicePairRef.current,
            })
            : bankId
              ? refreshListeningAudio(bankId)
              : savedListeningAudio(savedId || '', undefined, speedRef.current);
          void refresh.then((url) => {
            if (playId !== playIdRef.current || pausedRef.current) return;
            if (!url) {
              console.log(JSON.stringify({ listening: 'bank_audio_failed', bankId, slow: playModeRef.current === 'slow' }));
              setIsSpeaking(false);
              setError('Could not play audio. Please try again.');
              return;
            }
            if (playModeRef.current === 'slow') lessonSlowUrlRef.current = url;
            else lessonAudioUrlRef.current = url;
            audio.src = url;
            void audio.play().catch(() => {
              if (playId !== playIdRef.current) return;
              console.log(JSON.stringify({ listening: 'bank_audio_failed', bankId }));
              setIsSpeaking(false);
              setError('Could not play audio. Please try again.');
            });
          }).catch(() => {
            if (playId !== playIdRef.current) return;
            console.log(JSON.stringify({ listening: 'bank_audio_failed', bankId }));
            setIsSpeaking(false);
            setError('Could not play audio. Please try again.');
          });
          return;
        }
        if (bankId) console.log(JSON.stringify({ listening: 'bank_audio_failed', bankId }));
        setIsSpeaking(false);
        setError('Could not play audio. Your browser may not support this feature.');
      };
      setPlaybackRate(playModeRef.current === 'slow' ? 0.75 : 1);
      setIsSpeaking(true);
      isSpeakingRef.current = true;
      setCurrentWordIndex(null);
      audio.play().catch(() => {
        if (playId !== playIdRef.current) return;
        setIsSpeaking(false);
        setError('Could not play audio. Your browser may not support this feature.');
      });
      return;
    }
    if (practiceType === 'listening') {
      console.log(JSON.stringify({ listening: 'browser_tts', reason: 'azure_unavailable' }));
    }
    if (keepClock) {
      setIsSpeaking(true);
      isSpeakingRef.current = true;
    } else {
      setIsSpeaking(false);
    }
    if (!keepClock) setCurrentWordIndex(null);
    firstBoundaryHeardRef.current = false;

    const words = story.split(/\s+/).filter(Boolean);
    const lessonTurns = dialogueTurns.length ? dialogueTurns : parseDialogue(story);
    const dialogueLines = contentFormat === 'dialogue' ? speechLines(lessonTurns) : [];
    const speakingDialogue = dialogueLines.length > 0 && options?.text == null;
    const startTurn = speakingDialogue ? Math.max(0, Math.min(dialogueLines.length - 1, options?.fromTurn ?? 0)) : 0;
    const isAndroid = isAndroidUserAgent(navigator.userAgent);
    const timing = speechTiming(rate);
    if (keepClock) {
      playbackStartRef.current = Date.now() - elapsedMsRef.current;
    } else {
      const duration = speakingDialogue
        ? dialogueLines.reduce((sum, line) => sum + estimateSpeechMs(line.text, rate), 0)
        : estimateSpeechMs(story, rate);
      durationMsRef.current = duration;
      playbackStartRef.current = Date.now();
      elapsedMsRef.current = 0;
      setDurationMs(duration);
      setElapsedMs(0);
      setActiveTurn(null);
    }
    setPlaybackRate(rate);
    runProgressClock();

    const noteFraction = (fraction: number) => {
      if (pausedRef.current) return;
      const elapsed = Math.max(0, Math.min(1, fraction)) * durationMsRef.current;
      playbackStartRef.current = Date.now() - elapsed;
      elapsedMsRef.current = Math.min(durationMsRef.current, elapsed);
      setElapsedMs(elapsedMsRef.current);
    };

    const clearHighlight = () => {
      if (highlightTimerRef.current) {
        clearInterval(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };

    const startFallback = () => {
      let i = 0;
      setCurrentWordIndex(0);
      let remainingPauseMs = 0;
      highlightTimerRef.current = window.setInterval(() => {
        if (pausedRef.current) return;
        if (!isSpeakingRef.current) {
          clearHighlight();
          return;
        }
        if (remainingPauseMs > 0) {
          remainingPauseMs -= timing.msPerWord;
          if (remainingPauseMs <= 0) {
            remainingPauseMs = 0;
            i += 1;
          } else {
            return;
          }
        } else {
          i += 1;
        }
        if (i >= words.length) {
          clearHighlight();
          setIsSpeaking(false);
          setCurrentWordIndex(null);
          setElapsedMs(durationMsRef.current);
          return;
        }
        setCurrentWordIndex(i);
        noteFraction(words.length ? i / words.length : 0);
        const previousWord = words[i - 1];
        if (previousWord) {
          const lastChar = previousWord.slice(-1);
          if (/[.!?]$/.test(lastChar)) remainingPauseMs = timing.sentencePause;
          else if (/[,:;]$/.test(lastChar)) remainingPauseMs = timing.commaPause;
        }
      }, timing.msPerWord);
    };

    const finish = () => {
      if (playId !== playIdRef.current || pausedRef.current) return;
      if (boundaryFallbackTimerRef.current) {
        clearTimeout(boundaryFallbackTimerRef.current);
        boundaryFallbackTimerRef.current = null;
      }
      clearHighlight();
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      pauseModeRef.current = null;
      setIsSpeaking(false);
      setIsPaused(false);
      setCurrentWordIndex(null);
      setActiveTurn(null);
      elapsedMsRef.current = durationMsRef.current;
      setElapsedMs(durationMsRef.current);
    };

    const failToStart = () => {
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      if (boundaryFallbackTimerRef.current) {
        clearTimeout(boundaryFallbackTimerRef.current);
        boundaryFallbackTimerRef.current = null;
      }
      pausedRef.current = false;
      pauseModeRef.current = null;
      durationMsRef.current = 0;
      elapsedMsRef.current = 0;
      setDurationMs(0);
      setElapsedMs(0);
      setIsPaused(false);
      setIsSpeaking(false);
      setError('Could not play audio. Your browser may not support this feature.');
    };

    const handleError = (event: SpeechSynthesisErrorEvent) => {
      if (playId !== playIdRef.current || pausedRef.current) return;
      if (boundaryFallbackTimerRef.current) {
        clearTimeout(boundaryFallbackTimerRef.current);
        boundaryFallbackTimerRef.current = null;
      }
      clearHighlight();
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      const err = event.error || '';
      if (stoppedByUserRef.current || err === 'interrupted' || err === 'canceled') {
        setIsSpeaking(false);
        setCurrentWordIndex(null);
        return;
      }
      setError('Could not play audio. Your browser may not support this feature.');
      setIsSpeaking(false);
      setCurrentWordIndex(null);
    };

    if (speakingDialogue) {
      const lines = dialogueLines.slice(startTurn);
      void readSpeechVoices().then((liveVoices) => {
        if (playId !== playIdRef.current || pausedRef.current) return;
        const voices = voicesBySpeaker(speakersWithGender(lessonTurns), listedVoices(liveVoices));
        try {
          lines.forEach((line, index) => {
            const utterance = new SpeechSynthesisUtterance(line.text);
            const choice = voices[line.speaker.toLowerCase()] ?? Object.values(voices)[0];
            assignEnUsVoice(utterance, liveVoices, choice);
            utterance.rate = rate * (choice?.rateScale ?? 1);
            utterance.onstart = () => {
              if (playId !== playIdRef.current) return;
              setActiveTurn(line.turnIndex);
              setIsSpeaking(true);
            };
            utterance.onend = () => {
              if (index === lines.length - 1) finish();
            };
            utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
              const err = event.error || '';
              if (err === 'interrupted' || err === 'canceled') return;
              handleError(event);
            };
            window.speechSynthesis.speak(utterance);
          });
          setIsSpeaking(true);
        } catch {
          failToStart();
        }
      });
      return;
    }

    if (isAndroid) {
      void readSpeechVoices().then((liveVoices) => {
        window.setTimeout(() => {
          if (playId !== playIdRef.current || pausedRef.current) return;
          const utterance = new SpeechSynthesisUtterance(spoken);
          assignEnUsVoice(utterance, liveVoices, narrationVoice(listedVoices(liveVoices)));
          utterance.rate = rate;
          utterance.onend = finish;
          utterance.onerror = handleError;
          utteranceRef.current = utterance;
          try {
            window.speechSynthesis.speak(utterance);
            setIsSpeaking(true);
          } catch {
            failToStart();
          }
        }, 60);
      });
      return;
    }

    void readSpeechVoices().then((liveVoices) => {
      window.setTimeout(() => {
      if (playId !== playIdRef.current || pausedRef.current) return;
      if (!keepClock) {
        boundaryFallbackTimerRef.current = window.setTimeout(() => {
          if (!firstBoundaryHeardRef.current && !pausedRef.current) startFallback();
        }, 900);
      }
      const utterance = new SpeechSynthesisUtterance(spoken);
      assignEnUsVoice(utterance, liveVoices, narrationVoice(listedVoices(liveVoices)));
      utterance.rate = rate;
      if (!keepClock) utterance.onboundary = (event: SpeechSynthesisEvent) => {
        if (pausedRef.current) return;
        if (!firstBoundaryHeardRef.current) {
          firstBoundaryHeardRef.current = true;
          if (boundaryFallbackTimerRef.current) {
            clearTimeout(boundaryFallbackTimerRef.current);
            boundaryFallbackTimerRef.current = null;
          }
          clearHighlight();
        }
        const charIndex = event.charIndex ?? 0;
        noteFraction(charIndex / Math.max(story.length, 1));
        let count = 0;
        for (let i = 0; i < words.length; i++) {
          count += words[i].length + 1;
          if (count > charIndex) {
            setCurrentWordIndex(i);
            break;
          }
        }
      };
      utterance.onend = finish;
      utterance.onerror = handleError;
      utteranceRef.current = utterance;
      try {
        window.speechSynthesis.speak(utterance);
        setIsSpeaking(true);
      } catch {
        if (boundaryFallbackTimerRef.current) {
          clearTimeout(boundaryFallbackTimerRef.current);
          boundaryFallbackTimerRef.current = null;
        }
        failToStart();
      }
      }, 60);
    });
  }, [contentFormat, dialogueTurns, practiceType, story, runProgressClock]);

  const pausePlayback = useCallback(() => {
    if (pausedRef.current || !isSpeakingRef.current) return;
    const stored = audioRef.current;
    if (stored && lessonAudioUrlRef.current && !stored.paused) {
      stored.pause();
      const elapsed = Math.round(stored.currentTime * 1000);
      elapsedMsRef.current = elapsed;
      setElapsedMs(elapsed);
      pausedRef.current = true;
      setIsPaused(true);
      pauseModeRef.current = 'audio';
      setIsSpeaking(false);
      isSpeakingRef.current = false;
      return;
    }
    const frozen = Math.min(durationMsRef.current, Math.max(0, Date.now() - playbackStartRef.current));
    elapsedMsRef.current = frozen;
    setElapsedMs(frozen);
    pausedRef.current = true;
    setIsPaused(true);

    const android = isAndroidUserAgent(navigator.userAgent);
    let native = false;
    if (!android && window.speechSynthesis.speaking) {
      try {
        window.speechSynthesis.pause();
        native = window.speechSynthesis.paused === true && window.speechSynthesis.speaking === true;
      } catch {
        native = false;
      }
    }
    if (native) {
      pauseModeRef.current = 'native';
      return;
    }

    pauseModeRef.current = 'restart';
    playIdRef.current += 1;
    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.cancel();
    } catch { /* ignore */ }
    setIsSpeaking(false);
  }, []);

  const seekPlayback = useCallback((fraction: number) => {
    const audio = audioRef.current;
    const duration = durationMsRef.current;
    if (!audio || !duration || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const next = Math.max(0, Math.min(duration, fraction * duration));
    try {
      audio.currentTime = next / 1000;
    } catch {
      return;
    }
    elapsedMsRef.current = next;
    setElapsedMs(next);
    playbackStartRef.current = Date.now() - next;
  }, []);

  const resumePlayback = useCallback(() => {
    if (!pausedRef.current) return;
    if (pauseModeRef.current === 'audio' && audioRef.current && lessonAudioUrlRef.current) {
      pausedRef.current = false;
      pauseModeRef.current = null;
      setIsPaused(false);
      setIsSpeaking(true);
      isSpeakingRef.current = true;
      audioRef.current.playbackRate = rateRef.current || 1;
      void audioRef.current.play().catch(() => {
        setIsSpeaking(false);
        setError('Could not play audio. Your browser may not support this feature.');
      });
      return;
    }
    const elapsed = elapsedMsRef.current;
    const rate = rateRef.current || 1;
    if (pauseModeRef.current === 'native') {
      let resumed = false;
      try {
        window.speechSynthesis.resume();
        resumed = window.speechSynthesis.paused === false && window.speechSynthesis.speaking === true;
      } catch {
        resumed = false;
      }
      if (resumed) {
        pausedRef.current = false;
        pauseModeRef.current = null;
        setIsPaused(false);
        setIsSpeaking(true);
        playbackStartRef.current = Date.now() - elapsed;
        runProgressClock();
        return;
      }
    }
    if (contentFormat === 'dialogue') {
      const lines = speechLines(dialogueTurns.length ? dialogueTurns : parseDialogue(story));
      const durations = lines.map((line) => estimateSpeechMs(line.text, rate));
      const turn = resumeTurnIndex(durations, elapsed);
      playbackStartRef.current = Date.now() - elapsed;
      playSpeak(rate, { keepClock: true, fromTurn: turn });
      return;
    }
    const words = story.split(/\s+/).filter(Boolean);
    const index = resumeWordIndex(words, elapsed, durationMsRef.current);
    const text = textFromWordIndex(words, index);
    playbackStartRef.current = Date.now() - elapsed;
    playSpeak(rate, { text: text || story, keepClock: true });
  }, [contentFormat, dialogueTurns, playSpeak, runProgressClock, story]);

  const openStoryReview = () => {
    const next = withStoryReview(
      { questionIndex: currentQuestionIndex, answers: userAnswers, reviewOpen: storyReviewOpen },
      true
    );
    setCurrentQuestionIndex(next.questionIndex);
    setUserAnswers(next.answers);
    setStoryReviewOpen(next.reviewOpen);
  };

  const closeStoryReview = () => {
    const next = withStoryReview(
      { questionIndex: currentQuestionIndex, answers: userAnswers, reviewOpen: storyReviewOpen },
      false
    );
    setCurrentQuestionIndex(next.questionIndex);
    setUserAnswers(next.answers);
    setStoryReviewOpen(next.reviewOpen);
    stopSpeaking();
  };

  const modeButtonClass = (active: boolean) =>
    `flex flex-col items-center justify-center p-5 rounded-lg border-2 transition-all duration-200 ${
      active
        ? 'bg-blue-700 text-white border-blue-800 ring-4 ring-blue-300 shadow-md'
        : 'bg-white text-slate-900 border-slate-500 hover:border-blue-700 dark:bg-slate-800 dark:text-slate-50 dark:border-slate-300'
    }`;

  const formatButtonClass = (active: boolean) =>
    `flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all duration-200 ${
      active
        ? 'bg-blue-700 text-white border-blue-800 ring-4 ring-blue-300 shadow-md'
        : 'bg-white text-slate-900 border-slate-500 hover:border-blue-700 dark:bg-slate-800 dark:text-slate-50 dark:border-slate-300'
    }`;

  const configScreen = (
    <div className="config-setup w-full max-w-2xl mx-auto">
      {account.signedIn && <h1 className="sr-only">Practice English</h1>}
      <div className="mascot-header mb-4">
        <ConfigMascot id={configMascotId(practiceType, contentFormat)} size="sm" />
        <p className="mascot-header-copy text-lg font-semibold text-slate-900 dark:text-slate-50" role="status">
          Selected mode: {practiceType === 'reading' ? 'Reading' : 'Listening'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 mb-6" role="group" aria-label="Practice mode">
        <button
          type="button"
          onClick={() => setPracticeType('reading')}
          aria-pressed={practiceType === 'reading'}
          className={modeButtonClass(practiceType === 'reading')}
        >
          <span className="mb-2"><PixelArt src="/icons/practice_reading.png" size={32} /></span>
          <span className="choice-title font-semibold text-lg">Reading</span>
          {practiceType === 'reading' && <span className="choice-note mt-1 text-base text-blue-50">Selected</span>}
        </button>
        <button
          type="button"
          onClick={() => setPracticeType('listening')}
          aria-pressed={practiceType === 'listening'}
          className={modeButtonClass(practiceType === 'listening')}
        >
          <span className="mb-2"><PixelArt src="/icons/practice_listening.png" size={32} /></span>
          <span className="choice-title font-semibold text-lg">Listening</span>
          {practiceType === 'listening' && <span className="choice-note mt-1 text-base text-blue-50">Selected</span>}
        </button>
      </div>
      <div className="mb-6">
        <p className="mb-3 text-center text-lg font-semibold text-slate-900 dark:text-slate-50" role="status">
          Selected format: {contentFormat === 'dialogue' ? 'Dialogue' : 'Text'}
        </p>
        <div className="grid grid-cols-2 gap-4" role="group" aria-label="Format">
          <button
            type="button"
            onClick={() => setContentFormat('text')}
            aria-pressed={contentFormat === 'text'}
            className={formatButtonClass(contentFormat === 'text')}
          >
            <span className="mb-1"><PixelArt src="/icons/terms.png" size={32} /></span>
            <span className="choice-title font-semibold text-base">Text</span>
            <span className={`choice-note mt-0.5 text-center text-sm ${contentFormat === 'text' ? 'text-blue-50' : 'text-slate-700 dark:text-slate-200'}`}>
              A story or monologue
            </span>
          </button>
          <button
            type="button"
            onClick={() => setContentFormat('dialogue')}
            aria-pressed={contentFormat === 'dialogue'}
            className={formatButtonClass(contentFormat === 'dialogue')}
          >
            <span className="mb-1"><PixelArt src="/icons/practice_dialogue.png" size={32} /></span>
            <span className="choice-title font-semibold text-base">Dialogue</span>
            <span className={`choice-note mt-0.5 text-center text-sm ${contentFormat === 'dialogue' ? 'text-blue-50' : 'text-slate-700 dark:text-slate-200'}`}>
              Two speakers
            </span>
          </button>
        </div>
      </div>
      <Configurator
        config={config}
        setConfig={setConfig}
        onGenerate={handleGenerate}
        isLoading={isLoading}
        customTopic={customTopicText}
        customTopicsLeft={customTopicsLeft}
        onCustomTopic={setCustomTopicText}
        topicInputId={practiceType === 'listening' ? 'listening-topic' : 'reading-topic'}
        practiceType={practiceType}
        format={contentFormat}
      />
    </div>
  );

  const fontClass = 'text-xl';
  const androidDevice = isAndroidUserAgent(typeof navigator === 'undefined' ? '' : navigator.userAgent);

  const playSlower = async () => {
    const taskPackId = lessonTaskPackIdRef.current;
    const azure = Boolean(lessonAudioUrlRef.current)
      || lessonAzureOnlyRef.current
      || Boolean(lessonBankIdRef.current)
      || Boolean(lessonSavedIdRef.current)
      || Boolean(taskPackId);
    if (!azure) {
      playModeRef.current = 'normal';
      playSpeak(slowerPlaybackRate(speedRef.current));
      return;
    }
    if (!lessonSlowUrlRef.current) {
      setSlowPreparing(true);
      try {
        const url = taskPackId
          ? await taskListeningAudio({ packId: taskPackId, speed: speedRef.current, slow: true })
          : await listeningSlowAudio({
            speed: speedRef.current,
            bankId: lessonBankIdRef.current,
            savedLessonId: lessonSavedIdRef.current,
            format: contentFormat,
            story,
            dialogue: dialogueTurns,
            voicePair: lessonVoicePairRef.current,
          });
        if (!url) {
          console.log(JSON.stringify({ listening: 'browser_tts', reason: 'azure_unavailable', slow: true }));
          playModeRef.current = 'normal';
          playSpeak(slowerPlaybackRate(speedRef.current));
          return;
        }
        lessonSlowUrlRef.current = url;
      } catch {
        console.log(JSON.stringify({ listening: 'browser_tts', reason: 'azure_unavailable', slow: true }));
        playModeRef.current = 'normal';
        playSpeak(slowerPlaybackRate(speedRef.current));
        return;
      } finally {
        setSlowPreparing(false);
      }
    }
    playModeRef.current = 'slow';
    playSpeak(1);
  };

  const renderListeningControls = () => {
    if (retro) {
      return (
        <>
        <div className="mt-6">
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4 justify-center">
            <button
              type="button"
              onClick={() => {
                playModeRef.current = 'normal';
                playSpeak(speedRef.current);
              }}
              className="bg-green-700 hover:bg-green-800 text-white font-bold py-3 px-6 rounded-lg text-lg"
              data-audio="play"
            >
              Play
            </button>
            <button
              type="button"
              onClick={() => { void playSlower(); }}
              disabled={slowPreparing}
              className="bg-teal-700 hover:bg-teal-800 disabled:cursor-wait disabled:opacity-70 text-white font-bold py-3 px-6 rounded-lg text-lg"
              data-audio="slower"
            >
              {slowPreparing ? 'Preparing...' : 'Slower'}
            </button>
            {slowPreparing && (
              <p className="w-full text-center text-base font-semibold text-slate-900" role="status">
                Preparing slower audio...
              </p>
            )}
            <button type="button" onClick={stopSpeaking} className="bg-red-700 hover:bg-red-800 text-white font-bold py-3 px-6 rounded-lg text-lg" data-audio="stop">
              Stop
            </button>
            <button
              type="button"
              onClick={() => setShowTranscript(!showTranscript)}
              className="bg-amber-200 hover:bg-amber-300 text-slate-900 border-2 border-amber-700 font-bold py-3 px-6 rounded-lg text-lg"
              data-audio="transcript"
              aria-pressed={showTranscript}
              aria-expanded={showTranscript}
            >
              {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
            </button>
          </div>
          {durationMs > 0 && (
            <div className="mt-4 max-w-lg mx-auto flex w-full flex-col gap-3 sm:flex-row sm:items-center">
              {(isSpeaking || isPaused) && (
                <button
                  type="button"
                  onClick={isPaused ? resumePlayback : pausePlayback}
                  aria-pressed={isPaused}
                  className="shrink-0 bg-violet-700 hover:bg-violet-800 text-white font-bold py-3 px-5 rounded-lg text-lg"
                >
                  {isPaused ? 'Resume' : 'Pause'}
                </button>
              )}
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex justify-between gap-3 text-base font-medium text-slate-900">
                  <span>{formatSoundClock(elapsedMs)}</span>
                  <span data-audio-state={isPaused ? 'paused' : isSpeaking ? 'playing' : 'finished'}>
                    {isPaused ? 'Paused' : isSpeaking ? playbackRate != null && playbackRate < 1 ? 'Playing slower' : 'Playing' : 'Finished'}
                  </span>
                  <span>{formatSoundClock(durationMs)}</span>
                </div>
                <div
                  className="h-3 w-full overflow-hidden rounded-full bg-slate-300"
                  role="progressbar"
                  aria-label="Audio progress"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(durationMs)}
                  aria-valuenow={Math.round(Math.min(durationMs, elapsedMs))}
                >
                  <div className="h-full bg-blue-700" style={{ width: `${durationMs ? Math.min(100, (elapsedMs / durationMs) * 100) : 0}%` }} />
                </div>
              </div>
            </div>
          )}
        </div>
        {showTranscript && renderTranscriptText()}
      </>
      );
    }
    const audioKnown = Boolean(audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0);
    const playMode = isSpeaking ? 'pause' : isPaused ? 'resume' : 'play';
    const status = isPaused
      ? 'Paused'
      : isSpeaking
        ? playbackRate != null && playbackRate < 1
          ? 'Playing slower'
          : 'Playing'
        : durationMs > 0 && elapsedMs >= durationMs
          ? 'Finished'
          : 'Ready';
    return (
    <>
    <div className="sound-box">
      <div className="sound-main">
        <SoundPlayButton
          mode={playMode}
          onClick={() => {
            if (isSpeaking) pausePlayback();
            else if (isPaused) resumePlayback();
            else {
              playModeRef.current = 'normal';
              playSpeak(speedRef.current);
            }
          }}
        />
        <SoundWave
          progress={durationMs ? elapsedMs / durationMs : 0}
          elapsedMs={elapsedMs}
          durationMs={durationMs}
          canSeek={audioKnown}
          onSeek={seekPlayback}
          status={status}
        />
      </div>
      <div className="sound-pills">
        <button
          type="button"
          onClick={() => {
            playModeRef.current = 'normal';
            playSpeak(speedRef.current);
          }}
          className="sound-pill"
          data-audio="play"
        >
          Play
        </button>
        <button
          type="button"
          onClick={() => { void playSlower(); }}
          disabled={slowPreparing}
          className="sound-pill"
          data-audio="slower"
          aria-pressed={playbackRate != null && playbackRate < 1}
        >
          {slowPreparing ? 'Preparing...' : 'Slower'}
        </button>
        {(isSpeaking || isPaused) && (
          <button
            type="button"
            onClick={isPaused ? resumePlayback : pausePlayback}
            aria-pressed={isPaused}
            className="sound-pill"
            data-audio={isPaused ? 'play' : 'pause'}
          >
            {isPaused ? 'Resume' : 'Pause'}
          </button>
        )}
        <button
          type="button"
          onClick={stopSpeaking}
          className="sound-pill"
          data-audio="stop"
        >
          Stop
        </button>
        <button
          type="button"
          onClick={() => setShowTranscript(!showTranscript)}
          className="sound-pill"
          data-audio="transcript"
          aria-pressed={showTranscript}
          aria-expanded={showTranscript}
        >
          {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
        </button>
      </div>
      {slowPreparing && (
        <p className="sound-note" role="status">Preparing slower audio...</p>
      )}
      <span className="sr-only" data-audio-state={isPaused ? 'paused' : isSpeaking ? 'playing' : durationMs > 0 ? 'finished' : 'ready'} />
    </div>
    {showTranscript && renderTranscriptText()}
    </>
    );
  };

  const renderDialogueLines = (highlight: boolean) => {
    const turns: DialogueTurn[] = parseDialogue(story);
    return (
      <DialogueLines
        turns={turns}
        highlightIndex={highlight && !androidDevice ? activeTurn : null}
        className={`mt-4 leading-relaxed ${fontClass}`}
        transcript={highlight ? (androidDevice ? 'static' : 'synced') : undefined}
        renderLine={(line) => <DefinedText text={line} />}
      />
    );
  };

  const renderTranscriptText = () => {
    if (!showTranscript) return null;
    if (contentFormat === 'dialogue' && parseDialogue(story).length > 0) {
      return renderDialogueLines(true);
    }
    if (androidDevice) {
      return (
        <DefinedText
          text={story}
          transcript="static"
          className={`lesson-copy mt-6 block whitespace-pre-wrap leading-relaxed text-slate-900 dark:text-slate-50 ${fontClass}`}
        />
      );
    }
    return (
      <DefinedText
        text={story}
        transcript="synced"
        highlightIndex={currentWordIndex}
        className={`lesson-copy mt-6 block whitespace-pre-wrap leading-relaxed text-slate-900 dark:text-slate-50 ${fontClass}`}
      />
    );
  };

  const leaveExercise = () => {
    if (returnPlace === 'packs') window.history.back();
    else if (returnPlace === 'saved') go('/saved');
    else {
      setView('config');
      window.scrollTo({ top: 0 });
    }
  };
  const exerciseBackLabel = returnPlace === 'packs' ? 'Back to Task packs' : returnPlace === 'saved' ? 'Back to Saved lessons' : 'Back';

  const renderStoryScreen = () => (
    <>
      <BackButton onClick={leaveExercise} label={exerciseBackLabel} />
      <div className="phase2-lift bg-white dark:bg-slate-800 p-6 md:p-8 rounded-xl shadow-lg w-full max-w-3xl mx-auto">
        {contentFormat === 'dialogue' && (
          <div className="mb-3 flex justify-center">
            <Mascot id={configMascotId(practiceType, 'dialogue')} size="sm" />
          </div>
        )}
        <h2 className="text-lg sm:text-3xl font-bold text-center text-slate-900 dark:text-slate-50 whitespace-nowrap">
          {practiceType === 'reading'
            ? 'Read the story'
            : contentFormat === 'dialogue'
              ? 'Listen to the dialogue'
              : 'Listen to the text'}
        </h2>
        <p className="grammar-meta">
          {LEVELS.find((level) => level.value === config.level)?.label ?? config.level} · Topic: {storyTopic?.label ?? TOPICS.find((topic) => topic.value === config.topic)?.label ?? config.topic} · {contentFormat === 'dialogue' ? 'Dialogue' : 'Text'}
        </p>

        {practiceType === 'listening' && renderListeningControls()}

        {practiceType === 'reading' && (
          contentFormat === 'dialogue' && parseDialogue(story).length > 0 ? (
            renderDialogueLines(false)
          ) : (
            <DefinedText
              text={story}
              className={`lesson-copy mt-6 block whitespace-pre-wrap leading-relaxed text-slate-900 dark:text-slate-50 ${fontClass}`}
            />
          )
        )}

        {vocabulary.length > 0 && (
          <details
            className="vocab-fold mt-6 rounded-lg border-2 border-slate-400 bg-white p-3 dark:border-slate-500 dark:bg-slate-900"
            open={vocabOpen}
            onToggle={(event) => setVocabOpen(event.currentTarget.open)}
          >
            <summary className="cursor-pointer text-lg font-bold text-slate-900 dark:text-slate-50">View vocabulary</summary>
            <KeyVocabularyList
              items={vocabulary}
              savedKeys={savedTerms}
              signedIn={account.signedIn}
              missing={vocabState.missing}
              notice={vocabState.notice}
              onToggle={(item) => { void toggleVocab(item); }}
            />
          </details>
        )}

        {quizLoading && (
          <div className="mt-6 flex items-center justify-center gap-3 text-slate-900 dark:text-slate-50" role="status">
            <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-4 border-blue-700 border-t-transparent" aria-hidden="true"></span>
            <span className="text-base font-semibold">Writing the questions...</span>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-slate-300 dark:border-slate-600 flex flex-col sm:flex-row-reverse justify-center items-center gap-4">
          <button
            type="button"
            onClick={startQuiz}
            disabled={quizLoading || quiz.length === 0}
            className="w-full sm:w-auto bg-blue-700 hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 text-white font-bold py-3 px-8 rounded-lg text-lg"
          >
            {quizLoading ? 'Writing the questions...' : 'Start Quiz'}
          </button>
        </div>
      </div>
      <VocabularyModal
        isOpen={isVocabularyModalOpen}
        onClose={() => setIsVocabularyModalOpen(false)}
        vocabulary={vocabulary}
        savedKeys={savedTerms}
        signedIn={account.signedIn}
        missing={vocabState.missing}
        notice={vocabState.notice}
        onToggle={(item) => { void toggleVocab(item); }}
      />
    </>
  );

  const renderQuizScreen = () => {
    const question = quiz[currentQuestionIndex];
    const backLabel = practiceType === 'listening' ? 'Back to listening' : 'Back to story';
    const leaveQuiz = () => {
      setFinishing(false);
      setView('story');
      window.scrollTo({ top: 0 });
    };
    if (!question || !Array.isArray(question.options)) {
      return (
        <>
          <BackButton label={backLabel} onClick={leaveQuiz} />
          <p className="text-base" role="alert">This question could not be shown.</p>
        </>
      );
    }
    return (
      <>
        <BackButton label={backLabel} onClick={leaveQuiz} />
        <div className="phase2-lift bg-white dark:bg-slate-800 p-6 md:p-8 rounded-xl shadow-lg w-full max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-4 text-slate-900 dark:text-slate-50">
            {practiceType === 'reading' ? 'Reading Comprehension Quiz' : 'Listening Comprehension Quiz'}
          </h2>
          <button
            type="button"
            onClick={openStoryReview}
            className="mb-6 w-full bg-indigo-700 hover:bg-indigo-800 text-white font-bold py-3 px-4 rounded-lg text-lg"
          >
            {practiceType === 'reading' ? 'Review story' : 'Listen again'}
          </button>
          <div ref={quizQuestion.ref} className="quiz-question mb-4">
            <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
              Question {currentQuestionIndex + 1} of {quiz.length}
            </p>
            <div className="w-full bg-slate-300 dark:bg-slate-600 rounded-full h-2.5 mt-1">
              <div
                className="bg-blue-700 h-2.5 rounded-full transition-all"
                style={{ width: `${((currentQuestionIndex + 1) / quiz.length) * 100}%` }}
              ></div>
            </div>
          </div>
          <h3 className="lesson-copy text-xl md:text-2xl font-semibold mb-6 text-slate-900 dark:text-slate-50">{question.question}</h3>
          <div className="space-y-3">
            {presentOptions(question.options, `${question.question}|${question.options.join('\u0001')}`).map((option, index) => {
              const letter = getLetter(index);
              const chosen = userAnswers[currentQuestionIndex];
              const revealed = Boolean(chosen);
              const selected = chosen === option;
              const correct = option === question.correctAnswer;
              const tone = !revealed
                ? selected
                  ? 'border-blue-800 bg-blue-700 font-bold text-white'
                  : 'border-slate-400 bg-white text-slate-900 hover:bg-slate-100 dark:border-slate-400 dark:bg-slate-700 dark:text-slate-50'
                : correct
                  ? 'border-green-700 bg-green-100 font-bold text-slate-900'
                  : selected
                    ? 'border-red-700 bg-red-100 font-bold text-slate-900'
                    : 'border-slate-300 bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200';
              return (
                <button
                  type="button"
                  key={index}
                  aria-pressed={selected}
                  disabled={revealed}
                  onClick={() => handleAnswerSelect(option)}
                  className={`quiz-option w-full text-left p-4 rounded-lg border-2 text-lg ${tone}`}
                >
                  <span className="font-semibold">{letter}.</span>
                  {' '}
                  {option}
                </button>
              );
            })}
          </div>
          {userAnswers[currentQuestionIndex] && (
            <AnswerFeedback
              resetKey={currentQuestionIndex}
              correct={userAnswers[currentQuestionIndex] === question.correctAnswer}
              verdict={answerStatus(userAnswers[currentQuestionIndex] === question.correctAnswer, question.correctAnswer)}
              actionLabel={currentQuestionIndex < quiz.length - 1 ? 'Next Question' : 'Finish Quiz'}
              onAction={handleNextQuestion}
              actionBusy={finishing}
            >
              {question.explanation && <p className="mt-2"><span className="font-semibold">Why: </span>{question.explanation}</p>}
              <SpanishWhy text={[
                answerStatus(userAnswers[currentQuestionIndex] === question.correctAnswer, question.correctAnswer),
                question.explanation,
              ].filter(Boolean).join(' ')} />
            </AnswerFeedback>
          )}
        </div>
      </>
    );
  };

  const renderResultsScreen = () => {
    const score = quiz.reduce(
      (acc, question, index) => acc + (question.correctAnswer === userAnswers[index] ? 1 : 0),
      0
    );
    const percentage = quiz.length ? Math.round((score / quiz.length) * 100) : 0;
    const feedback = scoreFeedback(percentage);

    return (
      <>
        <BackButton onClick={leaveExercise} label={exerciseBackLabel} />
        <div className="phase2-lift bg-white dark:bg-slate-800 p-6 md:p-8 rounded-xl shadow-lg w-full max-w-3xl mx-auto">
        <h2 className="text-3xl font-bold text-center mb-2 text-slate-900 dark:text-slate-50">Quiz Complete!</h2>
        {!resultCelebrate && (
          <div className="mb-3 flex justify-center">
            <Mascot id={resultMascotId(score, quiz.length, percentage)} size="md" />
          </div>
        )}
        <p className="text-center text-xl text-slate-800 dark:text-slate-100 mb-2">
          You scored {score} out of {quiz.length} ({percentage}%)
        </p>
        {!resultCelebrate && (
          <p className="mascot-encourage mb-2 text-slate-800 dark:text-slate-100">{resultEncouragement(score, quiz.length, percentage)}</p>
        )}
        <p className="text-center text-lg font-semibold text-blue-800 dark:text-blue-200">{feedback}</p>
          <div className="mb-6 flex justify-center"><SpanishWhy text={feedback} /></div>
          <div className="space-y-4">
            {quiz.map((question, index) => {
              const userAnswer = userAnswers[index];
              const correctText = question.correctAnswer;
              const userIdx = question.options.findIndex((option) => option === userAnswer);
              const correctIdx = question.options.findIndex((option) => option === correctText);
              const userLetter = userIdx >= 0 ? getLetter(userIdx) : null;
              const correctLetter = correctIdx >= 0 ? getLetter(correctIdx) : null;
              const isCorrect = correctText === userAnswer;

              return (
                <div
                  key={index}
                  className={`p-4 rounded-lg border ${
                    isCorrect
                      ? 'border-green-700 bg-green-50 dark:bg-green-950 dark:border-green-600'
                      : 'border-red-700 bg-red-50 dark:bg-red-950 dark:border-red-600'
                  }`}
                >
                  <p className="font-semibold text-base text-slate-900 dark:text-slate-50 mb-2">
                    {index + 1}. {question.question}
                  </p>
                  <div className="flex items-start">
                    {isCorrect ? (
                      <CheckCircleIcon className="w-5 h-5 text-green-700 dark:text-green-300 mr-2 mt-0.5 flex-shrink-0" />
                    ) : (
                      <XCircleIcon className="w-5 h-5 text-red-700 dark:text-red-300 mr-2 mt-0.5 flex-shrink-0" />
                    )}
                    <p className="text-base text-slate-900 dark:text-slate-50">
                      Your answer: {userLetter ? `${userLetter}. ` : ''}{userAnswer || '—'}
                    </p>
                  </div>
                  {!isCorrect && (
                    <div className="flex items-start mt-1">
                      <CheckCircleIcon className="w-5 h-5 text-green-700 dark:text-green-300 mr-2 mt-0.5 flex-shrink-0" />
                      <p className="text-base text-slate-900 dark:text-slate-50">
                        Correct answer: {correctLetter ? `${correctLetter}. ` : ''}{correctText}
                      </p>
                    </div>
                  )}
                  {question.explanation && (
                    <p className="mt-3 text-base text-slate-900 dark:text-slate-50">
                      <span className="font-semibold">Why: </span>
                      {question.explanation}
                    </p>
                  )}
                  {question.supportingSentence && (
                    <p className="mt-2 text-base text-slate-900 dark:text-slate-50">
                      <span className="font-semibold">From the story: </span>
                      <span className="italic">“{question.supportingSentence}”</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-4">
            <button
              type="button"
              onClick={resetApp}
              className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 px-8 rounded-lg text-xl"
            >
              Try Another
            </button>
            <button
              type="button"
              onClick={() => setView('story')}
              className="bg-slate-700 hover:bg-slate-800 text-white font-bold py-3 px-8 rounded-lg text-xl"
            >
              Review Story
            </button>
          </div>
        </div>
      </>
    );
  };

  const welcomeOpen = account.signedIn && view === 'config' && account.lessonsUsed === 0 && !welcomeHidden && !welcomeSeen(account.userId);

  const renderContent = () => {
    switch (view) {
      case 'config':
        return welcomeOpen ? null : configScreen;
      case 'story':
        return renderStoryScreen();
      case 'quiz':
        return (
          <QuizErrorBoundary resetKey={currentQuestionIndex} onBack={() => { setFinishing(false); setView('story'); window.scrollTo({ top: 0 }); }}>
            <QuizScreen render={renderQuizScreen} />
          </QuizErrorBoundary>
        );
      case 'results':
        return renderResultsScreen();
      default:
        return configScreen;
    }
  };

  const vocabState = useSyncExternalStore(subscribeVocabulary, getVocabularyState, getVocabularyState);
  const savedTerms = savedMatchKeys(vocabState.rows.map((row) => row.term));
  useEffect(() => {
    setVocabSignInHandler(() => {
      setSignInOpen(true);
      setSignInPrompt(true);
    });
    return () => setVocabSignInHandler(null);
  }, []);
  useEffect(() => {
    if (path.startsWith('/vocabulary-preview')) return;
    const levelLabel = LEVELS.find((level) => level.value === config.level)?.label ?? config.level;
    const title = storyTopic?.label || '';
    const inLesson = view !== 'config';
    setVocabLessonContext({
      signedIn: account.signedIn,
      sourceType: inLesson ? practiceType : 'lookup',
      lessonTitle: inLesson ? title : '',
      topic: inLesson ? title : '',
      level: inLesson ? levelLabel : '',
      story: inLesson ? story : '',
    });
  }, [account.signedIn, view, practiceType, config.level, storyTopic, story, path]);
  useEffect(() => {
    if (!account.signedIn) return;
    void loadVocabulary();
  }, [account.signedIn, account.userId]);
  const toggleVocab = async (item: VocabularyItem) => {
    if (!account.signedIn) {
      setSignInOpen(true);
      setSignInPrompt(true);
      return;
    }
    const key = termKey(item.word);
    if (!key) return;
    const levelLabel = LEVELS.find((level) => level.value === config.level)?.label ?? config.level;
    const title = storyTopic?.label || '';
    const already = matchedSavedTerms(vocabState.rows.map((row) => row.term), item.word);
    const result = already.length
      ? await removeVocabularyWord(already[0])
      : await saveVocabularyWord({
        term: item.word,
        meaning: item.definition,
        example: sentenceWith(story, item.word),
        sourceType: practiceType,
        lessonTitle: title,
        topic: title,
        level: levelLabel,
      });
    if (result.missing) return;
    if (!already.length) {
      setWordToast(`Saved “${item.word}”`);
      window.setTimeout(() => setWordToast((current) => current === `Saved “${item.word}”` ? null : current), 2500);
    }
  };

  const legalPage = legalPageFromPath(window.location.pathname);
  if (!isKnownPath(path) && !(import.meta.env.DEV && path.includes('-preview'))) return <NotFound />;
  if (legalPage) return <Suspense fallback={<PageFallback />}><LegalDocument page={legalPage} locale={isItalianPath(path) ? 'it' : 'en'} /></Suspense>;
  if (learnerHelpPageFromPath(window.location.pathname)) return <Suspense fallback={<PageFallback />}><HelpPage audience="learner" /></Suspense>;
  if (helpPageFromPath(window.location.pathname)) return <Suspense fallback={<PageFallback />}><HelpPage /></Suspense>;
  if (import.meta.env.DEV && path.startsWith('/vocabulary-preview')) {
    return <VocabularyPreview scene={path.endsWith('/lesson') ? 'lesson' : 'list'} />;
  }
  if (import.meta.env.DEV && path.startsWith('/legends-preview')) {
    return <LegendsShot />;
  }
  if (import.meta.env.DEV && path.startsWith('/challenge-preview')) {
    return <ChallengeShot />;
  }
  if (import.meta.env.DEV && path.startsWith('/selector-preview')) {
    return <SelectorShot />;
  }
  if (import.meta.env.DEV && path.startsWith('/mail-preview')) {
    return <MailShot />;
  }
  if (import.meta.env.DEV && path.startsWith('/tasks-preview')) {
    const scene = path.endsWith('/saved') ? 'saved' : path.endsWith('/email') ? 'email' : path.endsWith('/complete') ? 'complete' : path.endsWith('/packs') ? 'packs' : 'tasks';
    return <TasksPreview scene={scene} />;
  }
  const sharedId = shareIdFromPath(path);
  if (path === '/share' || sharedId) return <Suspense fallback={<PageFallback />}><SharePage id={sharedId} /></Suspense>;
  if (!account.ready) return <AuthLoading />;
  const seoSlug = seoSlugFromPath(routePath);
  if (seoSlug) {
    return (
      <Suspense fallback={<PageFallback />}>
        <SeoPracticePage slug={seoSlug} signedIn={account.signedIn} />
      </Suspense>
    );
  }
  if (routePath === '/videoclub' && !account.signedIn && !isItalianPath(path)) {
    return (
      <div className="min-h-screen bg-slate-100 px-3 py-4 text-slate-900 dark:bg-slate-900 dark:text-slate-50">
        <Suspense fallback={<PageFallback />}><VideoclubPage signedIn={false} /></Suspense>
      </div>
    );
  }
  if (path === '/academy-sign-in') {
    return <Suspense fallback={<PageFallback />}><AcademyEntryPage signedIn={account.signedIn} plan={account.plan} academyRole={account.academyRole} /></Suspense>;
  }
  if (routePath === '/pilot' || routePath === '/admin/pilots') {
    return (
      <div className="flex min-h-screen flex-col bg-[#e7eef6] text-[#172033] dark:bg-[#172033] dark:text-slate-100">
        {routePath === '/pilot' ? <PilotRedeemPage signedIn={account.signedIn} /> : <PilotAdminPage signedIn={account.signedIn} />}
        <SiteFooter />
      </div>
    );
  }

  const showLanding = !account.signedIn;
  const guestChallenge = showLanding && routePath === '/daily-challenge';
  const guestSituations = showLanding && routePath === '/situations';
  const guestPacks = showLanding && isTaskPacksPath(path);
  const guestVideoclub = showLanding && routePath === '/videoclub' && isItalianPath(path);
  const guestItalianHome = showLanding && path === '/it';
  const guestLocalized = guestChallenge || guestSituations || guestPacks || guestVideoclub || guestItalianHome;
  const landingLocale: UiLocale = isItalianPath(path) ? 'it' : 'es';
  const guestCopy = firstContactCopy(landingLocale);
  const guestHome = homeHref(landingLocale);
  const inAcademy = account.academyRole === 'owner' || account.academyRole === 'student';
  const statusText = planStatusText(account.plan, account.lessonsLeft, account.academyRole === 'student');
  const inviteCode = (() => {
    try {
      const fromUrl = normalizeInviteCode(new URLSearchParams(window.location.search).get('code') || '');
      if (fromUrl) return fromUrl;
      return normalizeInviteCode(localStorage.getItem(ACADEMY_INVITE_KEY) || '');
    } catch {
      return '';
    }
  })();

  const signedOutPage = (
    <div className={`min-h-screen flex flex-col items-center px-3 pt-2 pb-4 sm:px-5 sm:pb-6 transition-colors duration-300 ${showLanding ? 'bg-[#e7eef6] text-[#172033] dark:bg-[#172033] dark:text-slate-100' : 'text-slate-900 dark:text-slate-50'}`}>
      <DictionaryPopup />
      {isLoading && loadingStartedAt != null && (
        <Loader
          startedAt={loadingStartedAt}
          estimateSeconds={loadingEstimate}
          note={loadingNote}
          onCancel={handleCancelGenerate}
          practiceType={practiceType}
          format={contentFormat}
        />
      )}
      {storyReviewOpen && view === 'quiz' && (
        <div
          className="fixed inset-0 z-40 min-h-screen overflow-y-auto bg-slate-100 px-3 py-4 text-slate-900 dark:bg-slate-900 dark:text-slate-50"
          role="dialog"
          aria-modal="true"
          aria-label={practiceType === 'reading' ? 'Review story' : 'Listen again'}
        >
          <div className="mx-auto w-full max-w-3xl">
            <BackButton onClick={closeStoryReview} label="Back to quiz" />
            <div className="phase2-lift rounded-xl bg-white p-6 shadow-lg dark:bg-slate-800">
              <p className="text-base font-semibold text-slate-900 dark:text-slate-50">
                You are on question {currentQuestionIndex + 1} of {quiz.length}. Your answers are saved.
              </p>
              {contentFormat === 'dialogue' && parseDialogue(story).length > 0 && (
                <div className="mb-3 flex justify-center">
                  <Mascot id={configMascotId(practiceType, 'dialogue')} size="sm" />
                </div>
              )}
              {practiceType === 'listening' ? (
                renderListeningControls()
              ) : (
                contentFormat === 'dialogue' && parseDialogue(story).length > 0 ? (
                  renderDialogueLines(false)
                ) : (
                  <DefinedText
                    text={story}
                    className={`lesson-copy mt-6 block whitespace-pre-wrap leading-relaxed text-slate-900 dark:text-slate-50 ${fontClass}`}
                  />
                )
              )}
              <button
                type="button"
                onClick={closeStoryReview}
                className="mt-8 w-full rounded-lg bg-blue-700 py-3 px-6 text-lg font-bold text-white hover:bg-blue-800"
              >
                Back to quiz
              </button>
            </div>
          </div>
        </div>
      )}
      {!account.signedIn && view !== 'story' && (
        <header className={`mb-2 w-full mx-auto ${showLanding ? (guestLocalized ? 'max-w-2xl md:max-w-3xl' : 'max-w-5xl') : 'max-w-4xl'}`}>
          <div className="flex items-center gap-2 sm:gap-4">
            <a
              href={guestLocalized ? guestHome : '/'}
              aria-label={guestLocalized ? guestCopy.chrome.homeAria : 'Go to home'}
              className="home-logo flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg no-underline sm:gap-3"
            >
              <UKFlagIcon className={`shrink-0 rounded-lg shadow-md ${showLanding ? 'h-10 w-10 sm:h-12 sm:w-12' : 'h-14 w-14 sm:h-20 sm:w-20'}`} />
              {showLanding ? (
                <span className="text-left text-lg font-fun leading-tight tracking-wide sm:text-2xl">
                  <span className="text-blue-800 dark:text-blue-300">Daily </span>
                  <span className="text-red-700 dark:text-red-400">English Test</span>
                </span>
              ) : (
                <span className="text-left text-2xl font-fun leading-tight tracking-wide sm:text-4xl">
                  <span className="text-blue-800 dark:text-blue-300">Your daily </span>
                  <span className="text-red-700 dark:text-red-400">English Test!</span>
                </span>
              )}
            </a>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {account.signedIn ? (
                <>
                  <p className="max-w-[12rem] truncate text-sm font-semibold text-slate-900 dark:text-slate-50">{account.email}</p>
                  {account.plan === 'free' && (
                    <p className="text-sm text-slate-800 dark:text-slate-100">
                      Free for now
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => { void signOut(); }}
                    className="rounded-lg border-2 border-slate-900 px-3 py-1.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 dark:border-slate-100 dark:text-white dark:hover:bg-slate-700"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => focusSignIn()}
                  className="min-h-11 rounded-lg bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800 sm:px-4 sm:text-base"
                >
                  {guestLocalized ? guestCopy.chrome.signIn : 'Sign in'}
                </button>
              )}
              {view === 'config' && (
                <button
                  type="button"
                  onClick={() => pickTheme(darkOn ? 'editorial' : 'dark')}
                  aria-pressed={darkOn}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 sm:px-4 sm:text-base dark:border-slate-100 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                >
                  {guestLocalized ? (darkOn ? guestCopy.chrome.lightMode : guestCopy.chrome.darkMode) : (darkOn ? 'Light mode' : 'Dark mode')}
                </button>
              )}
            </div>
          </div>
          {!showLanding && (
            <>
              <h2 className="mt-2 text-center text-lg font-bold text-slate-900 dark:text-white sm:text-2xl md:text-3xl">
                English Comprehension Practice
              </h2>
              <p className="mt-1 text-center text-base text-slate-800 dark:text-slate-100 sm:text-lg">
                Practice reading and listening with short stories and quizzes.
              </p>
            </>
          )}
        </header>
      )}

      {signInOpen && !account.signedIn && !showLanding && (
        <SignInBox prompt={signInPrompt} onClose={() => { setSignInOpen(false); setSignInPrompt(false); }} />
      )}

      {showLanding ? (
      <>
        {inviteCode && (
          <p
            role="status"
            className={`mb-4 w-full rounded-lg border-2 border-blue-700 bg-blue-50 px-4 py-3 text-base font-semibold text-slate-900 dark:border-blue-300 dark:bg-blue-950 dark:text-blue-50 ${guestLocalized ? 'max-w-2xl md:max-w-3xl' : 'max-w-5xl'}`}
          >
            {inviteBannerText(inviteName)}
          </p>
        )}
        {guestChallenge ? <DailyChallengeGuestLanding locale={landingLocale} /> : guestSituations ? <SituationsGuestLanding locale={landingLocale} /> : guestPacks ? <TaskPacksGuestLanding locale={landingLocale} /> : guestVideoclub ? <VideoclubGuestLanding locale={landingLocale} /> : <Landing locale={landingLocale} />}
      </>
      ) : (
      <main className="w-full">
        {view === 'config' && statusText && !inAcademy && (
          <p className="mx-auto mb-4 w-fit rounded-full border border-slate-300 bg-white px-3 py-1 text-sm font-semibold text-slate-800 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-100">
            {statusText}
          </p>
        )}
        {error && (
          <div className="w-full max-w-2xl mx-auto bg-red-100 border border-red-700 text-red-900 px-4 py-3 rounded-lg relative mb-6 text-base" role="alert">
            <strong className="font-bold">Error: </strong>
            <span className="block sm:inline">{error}</span>
          </div>
        )}
        {pilotExpired && <ExpiredPilotNotice />}
        {(paywall || (view === 'config' && freeAccountBlocked({
          plan: account.plan,
          lessonsLeft: account.lessonsLeft,
          academyRole: account.academyRole,
        }))) && (
          <FreeLimitNotice onPlans={() => go('/profile')} />
        )}
        {account.signedIn && view === 'config' && account.lessonsUsed === 0 && !welcomeHidden && !welcomeSeen(account.userId) && (
          <WelcomeGuide
            locale={uiLocale}
            onStart={() => {
              rememberWelcome(account.userId);
              setWelcomeHidden(true);
              welcomeStartRef.current = true;
              setPracticeType('reading');
              setContentFormat('text');
              setCustomTopicText('');
              setConfig((current) => ({
                ...current,
                level: cefrToLessonLevel(account.defaultLevel || current.level),
                topic: 'daily life',
                wordCount: 60,
                questionCount: 5,
              }));
            }}
            onSkip={() => {
              rememberWelcome(account.userId);
              setWelcomeHidden(true);
            }}
          />
        )}
        <LevelUnlockDialog />
        {wordToast && (
          <p className="fixed bottom-4 left-1/2 z-[80] max-w-[90vw] -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-3 text-center text-base font-semibold text-white" role="status">
            {wordToast}
          </p>
        )}
        <div key={`${view}-${view === 'quiz' ? currentQuestionIndex : 'page'}`} className="phase2-enter">
          {renderContent()}
        </div>
      </main>
      )}
      {!account.signedIn && <SiteFooter locale={guestLocalized ? landingLocale : 'en'} />}
    </div>
  );

  const shellItem: ShellItem = routePath === '/videoclub' ? 'videoclub' : routePath === '/situations' ? 'situations' : routePath === '/progress' ? 'progress' : routePath === '/scoreboard' ? 'scoreboard' : routePath === '/saved' ? 'saved' : routePath === '/vocabulary' ? 'vocabulary' : routePath === '/daily-challenge' ? 'challenge' : routePath === '/tasks' ? 'tasks' : isTaskPacksPath(path) ? 'packs' : routePath === '/retro-legends' ? 'legends' : routePath === '/profile' ? 'profile' : routePath === '/academy' ? 'academy' : routePath === '/join' ? 'join' : routePath === '/grammar' ? 'grammar' : 'lesson';
  const openPack = (id: string) => {
    const next = `/task-packs/${id}`;
    window.history.pushState({ taskPack: id }, '', next);
    setPath(next);
    window.scrollTo({ top: 0 });
  };
  const closePack = () => {
    const state = window.history.state as { taskPack?: string } | null;
    if (state?.taskPack) {
      window.history.back();
      return;
    }
    window.history.replaceState({}, '', '/task-packs');
    setPath('/task-packs');
    window.scrollTo({ top: 0 });
  };
  const go = (next: string, vocab?: { packId: string; mode: 'flashcards' | 'quiz' } | null) => {
    const clean = next.replace(/\/+$/, '') || '/';
    const current = window.location.pathname.replace(/\/+$/, '') || '/';
    if (current !== clean) window.history.pushState({}, '', clean);
    setPath(clean);
    setReturnPlace('home');
    setVocabTask(clean === '/vocabulary' ? vocab ?? null : null);
    setTaskSession(null);
    if (clean !== '/grammar') setGrammarTaskPackId(null);
    if (clean === '/grammar') setGrammarLaunch(null);
    if (clean === '/') {
      setCustomTopicText('');
      resetApp();
    }
    window.scrollTo({ top: 0 });
  };
  const openSaved = (row: SavedLessonRow) => {
    const lesson = row.lesson;
    if (lesson.mode === 'grammar') {
      const parsed = parseSavedGrammarLesson(lesson);
      if (!parsed) return;
      stopSpeaking();
      setReturnPlace('saved');
      grammarLaunchToken.current += 1;
      setTaskSession(null);
      setGrammarTaskPackId(null);
      setGrammarLaunch({ ...parsed, id: row.id, token: grammarLaunchToken.current, task: row.lesson.task === true });
      const here = window.location.pathname.replace(/\/+$/, '') || '/';
      if (here !== '/grammar') window.history.pushState({}, '', '/grammar');
      setPath('/grammar');
      window.scrollTo({ top: 0 });
      return;
    }
      stopSpeaking();
    setReturnPlace('saved');
    const quizItems = Array.isArray(lesson.quiz) ? lesson.quiz as QuizQuestion[] : [];
    setStory(String(lesson.story ?? ''));
    setQuiz(quizItems);
    setVocabulary(Array.isArray(lesson.vocabulary) ? lesson.vocabulary as VocabularyItem[] : []);
    setDialogueTurns(Array.isArray(lesson.dialogue) ? lesson.dialogue as DialogueTurn[] : parseDialogue(String(lesson.story ?? '')));
    setUserAnswers(new Array(quizItems.length).fill(''));
    setCurrentQuestionIndex(0);
    setStoryReviewOpen(false);
    setTaskSession(null);
    setGrammarTaskPackId(null);
    setPracticeType(lesson.mode === 'listening' ? 'listening' : 'reading');
    setContentFormat(lesson.format === 'dialogue' ? 'dialogue' : 'text');
    if (typeof lesson.level === 'string') setConfig((current) => ({ ...current, level: lesson.level as string }));
    setStoryTopic({ label: String(lesson.title ?? lesson.topic ?? 'Lesson'), surprise: false });
    const savedListening = lesson.mode === 'listening';
    lessonBankIdRef.current = savedListening && typeof lesson.bankId === 'string' ? lesson.bankId : null;
    lessonTaskPackIdRef.current = null;
    lessonSlowUrlRef.current = null;
    lessonVoicePairRef.current = typeof lesson.voicePair === 'number' ? lesson.voicePair : null;
    playModeRef.current = 'normal';
    lessonSavedIdRef.current = savedListening ? row.id : null;
    listeningSaveRef.current = Promise.resolve(savedListening ? row.id : null);
    lessonAzureOnlyRef.current = savedListening;
    rememberAudio(null);
    if (savedListening) {
      const savedId = row.id;
      void savedListeningAudio(savedId, undefined, speedRef.current).then((url) => {
        if (lessonSavedIdRef.current !== savedId) return;
        if (url) rememberAudio(url);
      }).catch(() => undefined);
    }
    setView('story');
    const current = window.location.pathname.replace(/\/+$/, '') || '/';
    if (current !== '/') window.history.pushState({}, '', '/');
    setPath('/');
    window.scrollTo({ top: 0 });
  };
  const cefr = normalizeCefr(account.defaultLevel);

  const openTaskPiece = (piece: PracticePiece, packId: string, slot: 'reading' | 'listening') => {
    stopSpeaking();
    setReturnPlace('packs');
    const quizItems = Array.isArray(piece.quiz) ? piece.quiz as QuizQuestion[] : [];
    setStory(piece.story);
    setQuiz(quizItems);
    setVocabulary(Array.isArray(piece.vocabulary) ? piece.vocabulary as VocabularyItem[] : []);
    setDialogueTurns(Array.isArray(piece.dialogue) ? piece.dialogue as DialogueTurn[] : parseDialogue(piece.story));
    setUserAnswers(new Array(quizItems.length).fill(''));
    setCurrentQuestionIndex(0);
    setStoryReviewOpen(false);
    setPracticeType(slot);
    setContentFormat(piece.format === 'dialogue' ? 'dialogue' : 'text');
    setConfig((current) => ({ ...current, level: piece.level }));
    setStoryTopic({ label: piece.title, surprise: false });
    lessonSavedIdRef.current = null;
    listeningSaveRef.current = Promise.resolve(null);
    lessonSlowUrlRef.current = null;
    lessonVoicePairRef.current = typeof piece.voicePair === 'number' ? piece.voicePair : null;
    playModeRef.current = 'normal';
    lessonBankIdRef.current = slot === 'listening' && piece.bankId ? piece.bankId : null;
    lessonTaskPackIdRef.current = slot === 'listening' ? packId : null;
    lessonAzureOnlyRef.current = slot === 'listening';
    rememberAudio(null);
    if (slot === 'listening') {
      const taskPackId = packId;
      void taskListeningAudio({ packId: taskPackId, speed: speedRef.current }).then((url) => {
        if (lessonTaskPackIdRef.current !== taskPackId) return;
        if (url) rememberAudio(url);
      }).catch(() => undefined);
    }
    setTaskSession({
      packId,
      slot,
      level: piece.level,
      levelLabel: piece.levelLabel,
      format: piece.format,
      title: piece.title,
    });
    setGrammarTaskPackId(null);
    setView('story');
    const current = window.location.pathname.replace(/\/+$/, '') || '/';
    if (current !== '/') window.history.pushState({}, '', '/');
    setPath('/');
    window.scrollTo({ top: 0 });
  };
  const openTaskGrammar = (piece: GrammarPiece, packId: string) => {
    stopSpeaking();
    setReturnPlace('packs');
    grammarLaunchToken.current += 1;
    setGrammarTaskPackId(packId);
    setTaskSession(null);
    setGrammarLaunch({
      level: piece.level,
      exercise: piece.exercise,
      topic: piece.topic,
      title: piece.title,
      items: piece.items as GrammarLaunch['items'],
      grades: null,
      id: '',
      token: grammarLaunchToken.current,
      task: true,
    });
    const current = window.location.pathname.replace(/\/+$/, '') || '/';
    if (current !== '/grammar') window.history.pushState({}, '', '/grammar');
    setPath('/grammar');
    window.scrollTo({ top: 0 });
  };

  if (!account.signedIn && routePath === '/vocabulary') {
    return (
      <div className="min-h-screen bg-slate-100 px-3 py-6 text-slate-900 dark:bg-slate-900 dark:text-slate-50">
        <div className="mx-auto w-full max-w-xl">
          <h1 className="text-2xl font-bold">Vocabulary builder</h1>
          <p className="mt-2 text-base">Sign in to save words from your lessons and practice them. Academy students can use this too.</p>
          <div className="mt-4">
            <SignInBox />
          </div>
        </div>
      </div>
    );
  }

  if (!account.signedIn) return signedOutPage;
  if (!account.profileLoaded) return <AuthLoading />;
  if (!account.handle) {
    return <UsernameGate locale={uiLocale} onSaved={(handle) => { account.setHandle(handle); void account.refreshProfile(undefined, true); }} />;
  }
  if (!account.levelChosen) {
    return (
      <LevelGate
        locale={uiLocale}
        onSaved={(level) => {
          account.setLevelChosen(true);
          account.setDefaultLevel(level);
          setConfig((current) => ({ ...current, level: cefrToLessonLevel(level) }));
          void account.refreshProfile(undefined, true);
        }}
      />
    );
  }
  const publicName = account.handle;

  return (
    <AppShell
      active={shellItem}
      onNavigate={go}
      onSignOut={() => signOut()}
      email={account.email}
      status={statusText}
      showAcademy={account.plan === 'academy'}
      academyName={inAcademy ? (account.academyName ?? '') : null}
      academyRole={inAcademy ? account.academyRole : null}
      displayName={publicName}
    >
      <Suspense fallback={<PageFallback />}>
      {shellItem === 'grammar' && (
        <RetroWindow title="Grammar">
        <GrammarPage
          fontClass={fontClass}
          handle={account.handle}
          onHandle={account.setHandle}
          initialLevel={cefr === 'B1' || cefr === 'B2' || cefr === 'C1' ? cefr : 'B1'}
          resetNonce={grammarResetNonce}
          onActiveChange={setGrammarActive}
          onLessonsChanged={() => { void account.refreshProfile(undefined, true); }}
          onLessonsUsed={account.noteLessonsUsed}
          freeBlocked={freeAccountBlocked({
            plan: account.plan,
            lessonsLeft: account.lessonsLeft,
            academyRole: account.academyRole,
          })}
          onPlans={() => go('/profile')}
          launch={grammarLaunch}
          onTaskComplete={() => {
            if (grammarTaskPackId) void markTaskDone(grammarTaskPackId, 'grammar');
          }}
          onBack={() => {
            if (returnPlace === 'packs') window.history.back();
            else if (grammarLaunch?.task) go('/task-packs');
            else if (grammarLaunch?.id || returnPlace === 'saved') go('/saved');
            else go('/');
          }}
        />
        </RetroWindow>
      )}
      {(shellItem === 'tasks' || shellItem === 'packs') && (
        <RetroWindow title={shellItem === 'packs' ? 'Task packs' : 'Tasks'}>
        <TasksPage
          userId={account.userId}
          section={shellItem === 'packs' ? 'packs' : 'settings'}
          onOpenReading={(piece, packId) => openTaskPiece(piece, packId, 'reading')}
          onOpenListening={(piece, packId) => openTaskPiece(piece, packId, 'listening')}
          onOpenGrammar={openTaskGrammar}
          onOpenVocabulary={(packId, mode) => go('/vocabulary', { packId, mode })}
          onGoLessons={() => go('/')}
          onBack={() => go('/')}
          freeBlocked={freeAccountBlocked({
            plan: account.plan,
            lessonsLeft: account.lessonsLeft,
            academyRole: account.academyRole,
          })}
          onPlans={() => go('/profile')}
          onLessonsUsed={account.noteLessonsUsed}
          onOpenTasks={() => go('/tasks')}
          selectedPackId={taskPackIdFromPath(path)}
          onOpenPack={openPack}
          onClosePack={closePack}
        />
        </RetroWindow>
      )}
      {shellItem === 'progress' && (
        <RetroWindow title="My progress">
        <ProgressPage
          onCreate={() => go('/')}
          studentName={publicName}
          profileLevel={account.defaultLevel}
          onBack={() => go('/')}
        />
        </RetroWindow>
      )}
      {shellItem === 'scoreboard' && (
        <RetroWindow title="Scoreboard" sober>
        <ScoreboardPage displayName={publicName} profileLevel={account.defaultLevel} onBack={() => go('/')} />
        </RetroWindow>
      )}
      {shellItem === 'saved' && (
        <RetroWindow title="Saved lessons">
        <SavedLessonsPage onOpen={openSaved} onCreate={() => go('/')} onPracticeGrammar={() => go('/grammar')} onBack={() => go('/')} handle={account.handle} onHandle={account.setHandle} />
        </RetroWindow>
      )}
      {shellItem === 'challenge' && (
        <RetroWindow title="Daily challenge">
          <DailyChallengePage onBack={() => go('/')} handle={account.handle} onHandle={account.setHandle} />
        </RetroWindow>
      )}
      {shellItem === 'situations' && (
        <SituationsPage />
      )}
      {shellItem === 'videoclub' && (
        <VideoclubPage signedIn onHome={() => go('/')} />
      )}
      {shellItem === 'vocabulary' && (
        <RetroWindow title="Vocabulary builder">
        <VocabularyPage
          handle={account.handle}
          onHandle={account.setHandle}
          userId={account.userId}
          onSignIn={() => { setSignInOpen(true); setSignInPrompt(true); }}
          onBack={() => {
            if (vocabTask) window.history.back();
            else go('/');
          }}
          practice={vocabTask?.mode ?? null}
          onFinished={() => { if (vocabTask) void markTaskDone(vocabTask.packId, 'vocabulary'); }}
          onGoLessons={() => go('/')}
          voice={account.voice}
        />
        </RetroWindow>
      )}
      {shellItem === 'academy' && account.plan === 'academy' && (
        <RetroWindow title="My academy" sober>
          <AcademyPage ownerDisplayName={publicName} onBack={() => go('/')} />
        </RetroWindow>
      )}
      {shellItem === 'academy' && account.plan !== 'academy' && (
        <RetroWindow title="My academy" sober>
          <div>
            <BackButton onClick={() => go('/')} />
            <p className="text-base">This entrance is for academy owners. Your learner account stays individual.</p>
          </div>
        </RetroWindow>
      )}
      {shellItem === 'join' && (
        <JoinAcademyPage
          code={inviteCode}
          onJoined={() => {
            try {
              localStorage.removeItem(ACADEMY_INVITE_KEY);
              localStorage.removeItem(ACADEMY_INVITE_DISMISSED_KEY);
            } catch { /* ignore */ }
            void account.refreshProfile(undefined, true);
            go('/');
          }}
          onInvalidCode={() => {
            try { clearStoredAcademyInvite(localStorage); } catch { /* ignore */ }
          }}
          onNotNow={() => {
            try { localStorage.setItem(ACADEMY_INVITE_DISMISSED_KEY, inviteCode); } catch { /* ignore */ }
            go('/');
          }}
        />
      )}
      {shellItem === 'legends' && (
        <RetroWindow title="Retro Legends">
          <div className="mx-auto w-full max-w-2xl">
            <RetroLegendsPanel />
          </div>
        </RetroWindow>
      )}
      {shellItem === 'profile' && (
        <RetroWindow title="Profile">
        <ProfilePage
          userId={account.userId}
          email={account.email}
          plan={account.plan}
          lessonsLeft={account.lessonsLeft}
          theme={themeChoice}
          defaultLevel={cefr}
          speed={account.speed}
          displayName={publicName}
          username={account.handle}
          onUsername={(handle) => { account.setHandle(handle); void account.refreshProfile(undefined, true); }}
          academyRole={account.academyRole}
          academyName={account.academyName}
          onTheme={pickTheme}
          onSaved={(next) => {
            themeLock.current = false;
            setThemeChoice(next.theme);
            speedRef.current = next.speed;
            levelAppliedRef.current = true;
            setConfig((current) => ({ ...current, level: cefrToLessonLevel(next.defaultLevel) }));
            void account.refreshProfile(undefined, true);
          }}
          onAcademyChanged={() => { void account.refreshProfile(undefined, true); }}
          onBack={() => go('/')}
        />
        </RetroWindow>
      )}
      {shellItem === 'lesson' && <RetroWindow title={view === 'quiz' ? 'Quiz' : view === 'story' ? 'Lesson' : 'New exercise'}>{signedOutPage}</RetroWindow>}
      </Suspense>
      {resultCelebrate && view === 'results' && shellItem === 'lesson' && (
        <ExerciseComplete
          score={quiz.reduce((acc, question, index) => acc + (question.correctAnswer === userAnswers[index] ? 1 : 0), 0)}
          total={quiz.length}
          marks={quiz.map((question, index) => question.correctAnswer === userAnswers[index])}
          share={{
            handle: account.handle,
            onHandle: account.setHandle,
            prepare: practiceType === 'listening' ? async () => {
              const id = lessonSavedIdRef.current ?? await listeningSaveRef.current;
              if (id) lessonSavedIdRef.current = id;
              if (id) await savedListeningAudio(id, undefined, speedRef.current);
              if (id && shareResultRef.current) await rememberLessonResult(id, shareResultRef.current);
            } : undefined,
            linkFor: (next) => {
              const scored = shareResultRef.current;
              const correct = scored?.correct ?? quiz.filter((question, index) => question.correctAnswer === userAnswers[index]).length;
              const total = scored?.total ?? quiz.length;
              return buildShareLink(window.location.origin, {
              mode: practiceType === 'listening' ? 'listening' : 'reading',
              title: storyTopic?.label || 'Exercise',
              handle: next,
              percent: total ? Math.round((correct / total) * 100) : null,
              senderCorrect: correct,
              senderTotal: total,
              senderSeconds: scored ? scored.seconds : quizSecondsRef.current,
              lesson: {
                mode: practiceType,
                title: storyTopic?.label || 'Exercise',
                level: config.level,
                format: contentFormat,
              story,
              dialogue: dialogueTurns,
              quiz,
              ...(lessonSavedIdRef.current ? { savedLessonId: lessonSavedIdRef.current } : {}),
              ...(lessonBankIdRef.current ? { bankId: lessonBankIdRef.current } : {}),
              },
            });
            },
          }}
          onReview={() => setResultCelebrate(false)}
          onNew={resetApp}
        />
      )}
    </AppShell>
  );
};

export default App;
