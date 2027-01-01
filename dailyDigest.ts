import { createHmac, timingSafeEqual } from 'node:crypto';
import { TOPICS } from './constants.ts';
import { formatDuration, presentChallenge, type ChallengeLevel } from './dailyChallenge.ts';
import { tapeCoverId } from './data/vhsTapes.ts';
import { profileHandle } from './profileHandle.ts';
import {
  presentBoard,
  rowFromAttempts,
  weightedPercent,
  type BoardLevel,
  type ScoreAttempt,
} from './scoreboard.ts';
import { SITUATION_CARDS } from './situations/catalog.ts';
import { madridDayKey, TASK_PERIOD_ZONE, type TaskFrequency } from './tasks.ts';
import { readEnvValue, type EnvMap } from './taskMail.ts';
import {
  DIGEST_BLOCKS_ON,
  digestBlocksAllOff,
  type DigestBlocks,
} from './dailyDigestBlocks.ts';

export {
  DIGEST_BLOCKS_ON,
  digestBlocksAllOff,
  digestBlocksFromQuery,
  digestBlocksFromRow,
  type DigestBlocks,
} from './dailyDigestBlocks.ts';

export const DAILY_DIGEST_HTML_LIMIT = 102 * 1024;
export const DAILY_DIGEST_CAMPAIGN = 'daily_digest';
const LEVELS: ChallengeLevel[] = ['B1', 'B2', 'C1'];
const DEFAULT_ASSET_BASE = 'https://dailyenglishtest.es';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type DigestPackSummary = {
  slot: number;
  reading: string;
  listening: string;
  grammar: string;
};

export type DigestVhs = {
  title: string;
  year: number;
  genre: string;
  level: string;
  coverId: string;
  imageAlt: string;
  scene: string;
  quizCount: number;
};

export type DigestSituation = {
  level: ChallengeLevel;
  title: string;
  placeId: string;
  imageAlt: string;
};

export type DigestScoreRow = {
  alias: string;
  percent: number;
  seconds: number;
};

export type DigestScoreboard = {
  B1: DigestScoreRow[];
  B2: DigestScoreRow[];
  C1: DigestScoreRow[];
};

/** Yesterday's regular Reading, Listening, and Grammar practice. */
export type DigestPracticeRow = {
  alias: string;
  done: number;
  percent: number;
};

export type DigestPracticeScoreboard = {
  B1: DigestPracticeRow[];
  B2: DigestPracticeRow[];
  C1: DigestPracticeRow[];
};

export type DigestPracticePerson = {
  userId: string;
  alias: string;
  attempts: readonly ScoreAttempt[];
};

export const DIGEST_INDIVIDUAL_AUDIENCE = 'individual';

/** Same audience split as scoreboard_board_level: academy first, then owner, otherwise individuals. */
export function digestAudienceId(
  userId: string,
  memberAcademyByUser: ReadonlyMap<string, string>,
  ownerAcademyByUser: ReadonlyMap<string, string>,
): string {
  return memberAcademyByUser.get(userId) || ownerAcademyByUser.get(userId) || DIGEST_INDIVIDUAL_AUDIENCE;
}

export function digestUsersInAudience(
  audience: string,
  userIds: Iterable<string>,
  memberAcademyByUser: ReadonlyMap<string, string>,
  ownerAcademyByUser: ReadonlyMap<string, string>,
): Set<string> {
  const ids = new Set<string>();
  for (const userId of userIds) {
    if (!userId) continue;
    if (digestAudienceId(userId, memberAcademyByUser, ownerAcademyByUser) === audience) ids.add(userId);
  }
  return ids;
}

function digestRankKey(alias: string, userId: string): string {
  return `${alias}\t${userId}`;
}

export type DigestChallengePerson = {
  userId: string;
  alias: string;
  level: ChallengeLevel;
  correct: number;
  total: number;
  seconds: number;
};

export type DailyDigestInput = {
  baseUrl: string;
  day: string;
  unsubscribeToken: string;
  packs: DigestPackSummary[] | null;
  genericPacks: boolean;
  vhs: DigestVhs | null;
  situations: DigestSituation[];
  scoreboard: DigestScoreboard;
  /** Null omits the practice section after a query error. Empty levels still render. */
  practiceScoreboard?: DigestPracticeScoreboard | null;
  blocks?: DigestBlocks;
  /** `it` localizes chrome only. Null, missing, or `es` keeps today's English email byte-for-byte. */
  uiLocale?: 'es' | 'it' | null;
};

export type DigestRecipient = {
  userId: string;
  email: string;
  confirmed: boolean;
  emailReminders: boolean | null;
  digestOptOut: boolean;
  alreadySent: boolean;
  tasksEnabled: boolean;
  frequency: TaskFrequency;
  packsPerDay: number;
  packs: { slot: number; status: string; reading?: unknown; listening?: unknown; grammar?: unknown }[];
  blocks: DigestBlocks;
  uiLocale?: 'es' | 'it' | null;
};

export type DigestPhase = 'before' | 'ready' | 'retry' | 'force' | 'after';

export function dailyDigestEnabled(env: EnvMap): boolean {
  return readEnvValue(env, 'DAILY_DIGEST_ENABLED') === 'true';
}

export function madridHour(now = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: TASK_PERIOD_ZONE,
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(now);
  return Number(hour);
}

/** 08:00 Madrid sends ready packs. 09:00 retries. 10:00 sends the rest with a generic Task packs link. */
export function digestPhase(now = new Date()): DigestPhase {
  const hour = madridHour(now);
  if (hour < 8) return 'before';
  if (hour === 8) return 'ready';
  if (hour === 9) return 'retry';
  if (hour === 10) return 'force';
  return 'after';
}

export function digestDateLabel(day: string, locale: 'en' | 'it' = 'en'): string {
  const [year, month, date] = day.split('-').map((part) => Number(part));
  if (!year || !month || !date) return day;
  const stamp = new Date(Date.UTC(year, month - 1, date, 12));
  return new Intl.DateTimeFormat(locale === 'it' ? 'it-IT' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(stamp);
}

/** Mockup line: genre, level, scene, and quiz count. */
export function vhsDigestBlurb(vhs: DigestVhs | null, locale: 'en' | 'it' = 'en'): string {
  if (!vhs) return locale === 'it' ? 'Apri il club per guardare la cassetta di oggi.' : 'Open the club to watch today\'s tape.';
  const raw = (vhs.scene || vhs.imageAlt || 'today\'s scene').replace(/\.$/, '').trim();
  const scene = /^a scene\b/i.test(raw)
    ? raw.replace(/^a scene/i, 'A scene')
    : /^(an|a)\s+\S+/i.test(raw) && raw.split(/\s+/).length > 5
      ? raw.replace(/^a\b/i, 'A').replace(/^an\b/i, 'An')
      : `A scene in ${raw}`;
  const quiz = vhs.quizCount > 0 ? vhs.quizCount : 4;
  const questions = quiz === 1 ? '1 quiz question' : `${quiz} quiz questions`;
  if (locale === 'it') {
    const italianQuestions = quiz === 1 ? '1 domanda del quiz' : `${quiz} domande del quiz`;
    return `${vhs.genre} · ${vhs.level}. ${scene}, poi ${italianQuestions}. Vuoi un altro livello? Sfoglia gli scaffali del club e filtra per B1, B2 o C1.`;
  }
  return `${vhs.genre} · ${vhs.level}. ${scene}, followed by ${questions}. Want another level? Browse the club shelves and filter by B1, B2 or C1.`;
}

export function digestUrl(baseUrl: string, path: string, content: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  const url = new URL(path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`);
  url.searchParams.set('utm_source', 'email');
  url.searchParams.set('utm_medium', 'daily');
  url.searchParams.set('utm_campaign', DAILY_DIGEST_CAMPAIGN);
  url.searchParams.set('utm_content', content);
  return url.toString();
}

export function digestUnsubscribeSecret(env: EnvMap): string {
  return readEnvValue(env, 'DAILY_DIGEST_SECRET') || readEnvValue(env, 'TASKS_JOB_SECRET');
}

export function signDigestToken(userId: string, secret: string): string {
  const id = userId.trim();
  const sig = createHmac('sha256', secret).update(`daily-digest:${id}`).digest('base64url');
  return `${id}.${sig}`;
}

export function verifyDigestToken(token: string, secret: string): string | null {
  const clean = token.trim();
  const cut = clean.lastIndexOf('.');
  if (!secret || cut < 8) return null;
  const userId = clean.slice(0, cut);
  const given = clean.slice(cut + 1);
  if (!userId || !given) return null;
  const expected = createHmac('sha256', secret).update(`daily-digest:${userId}`).digest('base64url');
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return null;
  return timingSafeEqual(left, right) ? userId : null;
}

export function digestUnsubscribeUrl(baseUrl: string, token: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  return `${base}/api/daily-digest-unsubscribe?token=${encodeURIComponent(token)}`;
}

export function digestChooseUrl(baseUrl: string): string {
  return digestUrl(baseUrl, '/profile?daily-email=1#daily-email', 'choose_what_you_receive');
}

/** Registered, confirmed, Task packs emails still on, and not opted out of the digest. */
export function digestRecipientEligible(person: Pick<DigestRecipient, 'email' | 'confirmed' | 'emailReminders' | 'digestOptOut'>): boolean {
  const email = person.email.trim().toLowerCase();
  if (!person.confirmed || !email.includes('@') || email.endsWith('@example.com')) return false;
  if (person.emailReminders === false) return false;
  if (person.digestOptOut) return false;
  return true;
}

export function digestPacksReady(person: Pick<DigestRecipient, 'tasksEnabled' | 'frequency' | 'packsPerDay' | 'packs' | 'blocks'>): boolean {
  if (person.blocks?.tasks === false) return true;
  if (!person.tasksEnabled) return true;
  const wanted = person.frequency === 'weekly' ? 1 : Math.max(1, person.packsPerDay || 1);
  if (person.packs.length < wanted) return false;
  for (let slot = 1; slot <= wanted; slot += 1) {
    const pack = person.packs.find((row) => row.slot === slot);
    const status = pack?.status ?? '';
    if (status !== 'ready' && status !== 'blocked') return false;
  }
  return person.packs.some((pack) => pack.status === 'ready');
}

export function digestSendDecision(input: {
  person: DigestRecipient;
  phase: DigestPhase;
}): 'send' | 'wait' | 'skip' {
  if (!digestRecipientEligible(input.person) || input.person.alreadySent) return 'skip';
  if (digestBlocksAllOff(input.person.blocks)) return 'skip';
  if (input.phase === 'before' || input.phase === 'after') return 'skip';
  if (digestPacksReady(input.person)) return 'send';
  if (input.phase === 'force') return 'send';
  return 'wait';
}

export function digestUseGenericPacks(person: DigestRecipient, phase: DigestPhase): boolean {
  return phase === 'force' && !digestPacksReady(person);
}

export function topicLabel(value: string): string {
  const raw = value.trim();
  if (!raw) return 'Daily Life';
  const found = TOPICS.find((topic) => topic.value === raw || topic.label === raw);
  return found?.label ?? raw;
}

export function grammarLabel(piece: unknown): string {
  const row = piece && typeof piece === 'object' ? piece as { exercise?: unknown; title?: unknown } : null;
  const exercise = String(row?.exercise ?? '');
  if (exercise === 'phrasal') return 'Phrasal verbs';
  if (exercise === 'order') return 'Put in order';
  if (exercise === 'blanks') return 'Fill in the blanks';
  const title = String(row?.title ?? '').replace(/^Grammar:\s*/i, '').trim();
  return title || 'Grammar';
}

export function packSummaries(packs: DigestRecipient['packs']): DigestPackSummary[] {
  return packs
    .filter((pack) => pack.status === 'ready')
    .sort((left, right) => left.slot - right.slot)
    .map((pack) => {
      const reading = pack.reading && typeof pack.reading === 'object' ? pack.reading as { topic?: unknown; title?: unknown } : null;
      const listening = pack.listening && typeof pack.listening === 'object' ? pack.listening as { topic?: unknown; title?: unknown } : null;
      return {
        slot: pack.slot,
        reading: topicLabel(String(reading?.topic || reading?.title || '')),
        listening: topicLabel(String(listening?.topic || listening?.title || '')),
        grammar: grammarLabel(pack.grammar),
      };
    });
}

/** Same public name as the scoreboard email: a chosen @, then a saved alias, then the display name. */
export function digestScoreboardAlias(input: {
  handle?: string | null;
  scoreboardAlias?: string | null;
  displayName?: string | null;
  userId: string;
}): string {
  const chosen = profileHandle(String(input.handle ?? ''));
  if (chosen) return chosen;
  const picked = String(input.scoreboardAlias ?? '').trim();
  if (picked && !picked.includes('@')) return picked.slice(0, 40);
  const name = String(input.displayName ?? '').trim();
  if (name && !name.includes('@')) return name.slice(0, 40);
  return `Learner ${input.userId.slice(0, 4).toUpperCase()}`;
}

export function rankDigestScoreboard(people: readonly DigestChallengePerson[]): DigestScoreboard {
  const board: DigestScoreboard = { B1: [], B2: [], C1: [] };
  for (const level of LEVELS) {
    const ranked = presentChallenge(people.filter((person) => person.level === level).map((person) => ({
      alias: digestRankKey(person.alias, person.userId),
      isSelf: false,
      demo: false,
      correct: person.correct,
      total: person.total,
      seconds: person.seconds,
    }))).top.slice(0, 3);
    board[level] = ranked.flatMap((row) => {
      const userId = row.alias.slice(row.alias.lastIndexOf('\t') + 1);
      const person = people.find((item) => item.userId === userId && item.level === level);
      if (!person) return [];
      const percent = weightedPercent(person.correct, person.total);
      return [{
        alias: person.alias,
        percent: percent ?? 0,
        seconds: person.seconds,
      }];
    });
  }
  return board;
}

/**
 * Same ranking as the in-app Retro Scoreboard default: Most exercises, then higher percent.
 * The site groups that board by B1, B2, and C1, so this keeps the top 3 per level.
 * A blank or unknown lesson level stays out, matching scoreboard_board_level.
 */
export function rankDigestPracticeScoreboard(
  people: readonly DigestPracticePerson[],
  day: string,
): DigestPracticeScoreboard {
  const board: DigestPracticeScoreboard = { B1: [], B2: [], C1: [] };
  for (const level of LEVELS) {
    const rows = people.map((person) => {
      const filtered = person.attempts.filter((attempt) => madridDayKey(new Date(attempt.createdAt)) === day);
      return rowFromAttempts(digestRankKey(person.alias, person.userId), filtered, 'all', new Date(), false, level as BoardLevel);
    });
    const ranked = presentBoard(rows, 1, 'volume').top.slice(0, 3);
    board[level] = ranked.flatMap((row) => {
      const userId = row.alias.slice(row.alias.lastIndexOf('\t') + 1);
      const person = people.find((item) => item.userId === userId);
      if (!person) return [];
      const percent = weightedPercent(row.totalCorrect, row.totalAnswered);
      return [{
        alias: person.alias,
        done: row.totalDone,
        percent: percent ?? 0,
      }];
    });
  }
  return board;
}

export function situationEmailImage(placeId: string): string {
  const id = placeId === 'bank' ? 'bank-teller' : placeId;
  return `/email/situations/${id}.jpg`;
}

export function vhsEmailImage(coverId: string, tapeId = ''): string {
  return `/email/videoclub/${tapeCoverId(tapeId || coverId, coverId)}.jpg`;
}

export function situationTitles(situations: readonly DigestSituation[]): string[] {
  const titles: string[] = [];
  for (const level of LEVELS) {
    const row = situations.find((item) => item.level === level && item.title.trim());
    if (!row) continue;
    if (!titles.includes(row.title)) titles.push(row.title);
  }
  return titles;
}

export function sampleDailyDigest(baseUrl = DEFAULT_ASSET_BASE): DailyDigestInput {
  return {
    baseUrl,
    day: '2026-12-30',
    unsubscribeToken: 'preview',
    genericPacks: false,
    packs: [
      { slot: 1, reading: 'School / College', listening: 'Science', grammar: 'Phrasal verbs' },
      { slot: 2, reading: 'School / College', listening: 'Science', grammar: 'Phrasal verbs' },
    ],
    vhs: {
      title: 'The Silent Exchange',
      year: 1996,
      genre: 'Thriller',
      level: 'C1',
      coverId: 'last-boarding-call',
      imageAlt: 'VHS Video Club: a retro airport terminal at dusk',
      scene: 'A scene in a dimly lit underground parking garage',
      quizCount: 4,
    },
    situations: [
      { level: 'B1', title: 'At the Hotel', placeId: 'hotel', imageAlt: 'Real Life Situations: a hotel reception' },
      { level: 'B2', title: 'At the Pharmacy', placeId: 'pharmacy', imageAlt: 'A pharmacy counter.' },
      { level: 'C1', title: 'At the University', placeId: 'university', imageAlt: 'A university office.' },
    ],
    scoreboard: {
      B1: [
        { alias: '@ejemplo_lucia', percent: 100, seconds: 252 },
        { alias: '@ejemplo_mario', percent: 93, seconds: 230 },
        { alias: '@ejemplo_ana', percent: 93, seconds: 305 },
      ],
      B2: [
        { alias: '@ejemplo_carla', percent: 93, seconds: 380 },
        { alias: '@ejemplo_david', percent: 87, seconds: 341 },
        { alias: '@ejemplo_sara', percent: 80, seconds: 298 },
      ],
      C1: [
        { alias: '@jmgamez75', percent: 100, seconds: 358 },
        { alias: '@ejemplo_pablo', percent: 87, seconds: 430 },
        { alias: '@ejemplo_elena', percent: 80, seconds: 362 },
      ],
    },
    practiceScoreboard: {
      B1: [
        { alias: '@ejemplo_lucia', done: 6, percent: 92 },
        { alias: '@ejemplo_mario', done: 5, percent: 88 },
        { alias: '@ejemplo_ana', done: 4, percent: 95 },
      ],
      B2: [
        { alias: '@ejemplo_carla', done: 5, percent: 90 },
        { alias: '@ejemplo_david', done: 4, percent: 85 },
        { alias: '@ejemplo_sara', done: 3, percent: 80 },
      ],
      C1: [
        { alias: '@jmgamez75', done: 7, percent: 94 },
        { alias: '@ejemplo_pablo', done: 4, percent: 88 },
        { alias: '@ejemplo_elena', done: 3, percent: 83 },
      ],
    },
    blocks: { ...DIGEST_BLOCKS_ON },
  };
}

function digestPreheader(blocks: DigestBlocks, locale?: 'es' | 'it' | null): string {
  const chrome = digestChrome(locale);
  const parts: string[] = [];
  if (blocks.tasks) parts.push('Task packs');
  if (blocks.vhs) parts.push('VHS Video Club');
  if (blocks.situations) parts.push(chrome.preheaderSituation);
  if (blocks.scoreboard) parts.push(chrome.preheaderBoard);
  if (!parts.length) return chrome.preheaderEmpty;
  if (parts.length === 1) return `${parts[0]}.`;
  return `${parts.slice(0, -1).join(', ')} ${chrome.and} ${parts[parts.length - 1]}.`;
}

function digestChrome(locale: 'es' | 'it' | null | undefined) {
  if (locale !== 'it') {
    return {
      lang: 'en',
      subject: 'Your English for today',
      hero: 'Your English for today',
      packsHeading: 'Your Task packs',
      packsReady: 'Your packs for today are ready. Each pack has one reading, one listening and one grammar exercise.',
      packsGeneric: 'Open Task packs to see today\'s reading, listening, and grammar.',
      openPacks: 'Open Task packs',
      packsHint: 'You can change your level, number of packs or topics on the',
      tasksPage: 'Tasks page',
      vhsLead: 'VHS Video Club is a retro collection of English scenes. Watch or listen to the scene, then practise with a quiz, grammar and vocabulary.',
      todayExercise: 'Today\'s exercise',
      todayTape: 'Today\'s tape',
      openVhs: 'Open VHS Video Club',
      situationsLead: 'Practise everyday English conversations: listen, choose your replies and complete a mission. Choose your level once you are on the page.',
      todaySituations: 'Today\'s situations',
      todayConversations: 'Today\'s conversations',
      situationsNote: 'Each level has its own conversation today. Sign in to play today\'s situation.',
      openSituations: 'Open Real Life Situations',
      challengeBoard: 'Yesterday\'s Daily Challenge scoreboard',
      challengeRank: 'Top 3 per level · ranked by percent, then by shorter time.',
      liveBoard: 'See the live scoreboard',
      appear: 'Want to appear here tomorrow?',
      playChallenge: 'Play today\'s Daily Challenge',
      practiceBoard: 'Yesterday\'s practice scoreboard',
      practiceRank: 'Top 3 per level · most exercises, then higher percent.',
      practiceSee: 'See yesterday\'s practice scoreboard',
      practiceNote: 'This is practice. It is not a certificate and it does not promise a higher exam score.',
      receive: 'You receive this daily email because you have a Daily English Test account.',
      unsubscribe: 'Unsubscribe from the daily email',
      choose: 'Choose what you receive',
      managePacks: 'Manage Task packs',
      emailSettings: 'Email settings',
      openTape: 'Open today\'s tape.',
      preheaderSituation: 'today\'s Real Life situation',
      preheaderBoard: 'yesterday\'s scoreboard for B1, B2 and C1',
      preheaderEmpty: 'Your English for today.',
      and: 'and',
    };
  }
  return {
    lang: 'it',
    subject: 'Il tuo inglese di oggi',
    hero: 'Il tuo inglese di oggi',
    packsHeading: 'I tuoi Task packs',
    packsReady: 'I tuoi pack di oggi sono pronti. Ogni pack ha un esercizio di reading, uno di listening e uno di grammar.',
    packsGeneric: 'Apri i Task packs per vedere reading, listening e grammar di oggi.',
    openPacks: 'Apri i Task packs',
    packsHint: 'Puoi cambiare livello, numero di pack o argomenti nella',
    tasksPage: 'pagina Tasks',
    vhsLead: 'VHS Video Club è una raccolta rétro di scene in inglese. Guarda o ascolta la scena, poi fai pratica con un quiz, la grammar e il vocabolario.',
    todayExercise: 'Esercizio di oggi',
    todayTape: 'Cassetta di oggi',
    openVhs: 'Apri VHS Video Club',
    situationsLead: 'Fai pratica con conversazioni di tutti i giorni in inglese: ascolta, scegli le risposte e completa una missione. Scegli il livello quando sei sulla pagina.',
    todaySituations: 'Situazioni di oggi',
    todayConversations: 'Conversazioni di oggi',
    situationsNote: 'Ogni livello ha la sua conversazione di oggi. Entra per fare la situazione di oggi.',
    openSituations: 'Apri Real Life Situations',
    challengeBoard: 'Classifica della Daily Challenge di ieri',
    challengeRank: 'I primi 3 per livello · in ordine di percentuale, poi di tempo più breve.',
    liveBoard: 'Vedi la classifica live',
    appear: 'Vuoi comparire qui domani?',
    playChallenge: 'Fai la Daily Challenge di oggi',
    practiceBoard: 'Classifica della pratica di ieri',
    practiceRank: 'I primi 3 per livello · più esercizi, poi percentuale più alta.',
    practiceSee: 'Vedi la classifica della pratica di ieri',
    practiceNote: 'Questa è pratica. Non è un certificato e non promette un punteggio d\'esame più alto.',
    receive: 'Ricevi questa email giornaliera perché hai un account Daily English Test.',
    unsubscribe: 'Disiscriviti dall\'email giornaliera',
    choose: 'Scegli cosa ricevere',
    managePacks: 'Gestisci i Task packs',
    emailSettings: 'Impostazioni email',
    openTape: 'Open today\'s tape.',
    preheaderSituation: 'la situazione di Real Life di oggi',
    preheaderBoard: 'la classifica di ieri per B1, B2 e C1',
    preheaderEmpty: 'Il tuo inglese di oggi.',
    and: 'e',
  };
}

export function dailyDigestMessage(input: DailyDigestInput): { subject: string; html: string; text: string } {
  const base = (input.baseUrl || DEFAULT_ASSET_BASE).replace(/\/+$/, '');
  const blocks = input.blocks ?? DIGEST_BLOCKS_ON;
  const chrome = digestChrome(input.uiLocale);
  const subject = chrome.subject;
  const dateLabel = digestDateLabel(input.day, chrome.lang === 'it' ? 'it' : 'en');
  const unsub = digestUnsubscribeUrl(base, input.unsubscribeToken);
  const packsUrl = digestUrl(base, '/task-packs', 'task_packs');
  const tasksUrl = digestUrl(base, '/tasks', 'tasks_settings');
  const vhsUrl = digestUrl(base, '/videoclub', 'videoclub');
  const situationsUrl = digestUrl(base, '/situations', 'situations');
  const boardUrl = digestUrl(base, '/scoreboard', 'scoreboard');
  const practiceUrl = digestUrl(base, '/scoreboard?period=yesterday', 'practice_scoreboard');
  const challengeUrl = digestUrl(base, '/daily-challenge', 'scoreboard_daily_challenge');
  const settingsUrl = digestUrl(base, '/tasks', 'footer_settings');
  const chooseUrl = digestChooseUrl(base);
  const homeUrl = digestUrl(base, '/', 'footer_home');
  const titles = situationTitles(input.situations);
  const situation = input.situations.find((row) => row.placeId) ?? input.situations[0];
  const situationSrc = situation ? `${base}${situationEmailImage(situation.placeId)}` : `${base}/email/situations/hotel.jpg`;
  const situationAlt = situation?.imageAlt || 'Real Life Situations';
  const vhs = input.vhs;
  const vhsSrc = vhs ? `${base}${vhsEmailImage(vhs.coverId)}` : `${base}/email/videoclub/last-boarding-call.jpg`;
  const packLines = input.genericPacks || !input.packs?.length
    ? []
    : input.packs.map((pack) => `Pack ${pack.slot} · Reading: ${pack.reading} · Listening: ${pack.listening} · Grammar: ${pack.grammar}`);
  const packIntro = input.genericPacks || !packLines.length
    ? chrome.packsGeneric
    : chrome.packsReady;
  const tasksHtml = blocks.tasks ? `
  <tr><td class="px" style="padding:22px 24px 6px 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="36" valign="middle"><img src="${escapeHtml(base)}/email/icons/task_packs.png" width="28" height="28" alt="" style="display:block;border:0;"></td>
      <td valign="middle" style="font-family:${FONT};font-size:21px;font-weight:800;color:#0f172a;">${escapeHtml(chrome.packsHeading)}</td>
    </tr></table>
    <p style="margin:6px 0 0 0;font-family:${FONT};font-size:15px;line-height:1.5;color:#475569;">${escapeHtml(packIntro)}</p>
  </td></tr>
  ${packLines.length ? `<tr><td class="px" style="padding:6px 24px 4px 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;">
      <tr><td style="padding:12px 14px;font-family:${FONT};font-size:15px;line-height:1.6;color:#0f172a;">
        ${packLines.map((line) => escapeHtml(line)).join('<br>')}
      </td></tr>
    </table>
  </td></tr>` : ''}
  <tr><td class="px" style="padding:12px 24px 4px 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#1d4ed8" style="border-radius:8px;"><a href="${escapeHtml(packsUrl)}" target="_blank" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(chrome.openPacks)}</a></td></tr></table></td></tr>
  <tr><td class="px" style="padding:8px 24px 4px 24px;font-family:${FONT};font-size:13px;line-height:1.5;color:#64748b;">${escapeHtml(chrome.packsHint)} <a href="${escapeHtml(tasksUrl)}" style="color:#1d4ed8;">${escapeHtml(chrome.tasksPage)}</a>.</td></tr>` : '';
  const vhsHtml = blocks.vhs ? `
  <tr><td class="px" style="padding:22px 24px 0 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;">
      <tr><td style="padding:0;">
        <a href="${escapeHtml(vhsUrl)}" target="_blank"><img src="${escapeHtml(vhsSrc)}" width="550" height="309" alt="${escapeHtml(vhs?.imageAlt || 'VHS Video Club')}" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:10px 10px 0 0;background:#e2e8f0;color:#0f172a;font-family:${FONT};font-size:16px;"></a>
      </td></tr>
      <tr><td style="padding:16px 16px 18px 16px;">
        <h2 style="margin:0 0 6px 0;font-family:${FONT};font-size:21px;line-height:1.3;font-weight:800;color:#0f172a;">VHS Video Club</h2>
        <p style="margin:0 0 12px 0;font-family:${FONT};font-size:15px;line-height:1.5;color:#475569;">${escapeHtml(chrome.vhsLead)}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eff6ff;border-radius:8px;margin:0 0 14px 0;">
          <tr><td style="padding:10px 12px;">
            <p style="margin:0 0 2px 0;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#1d4ed8;">${escapeHtml(chrome.todayExercise)}</p>
            <p style="margin:0;font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700;color:#0f172a;">${escapeHtml(vhs ? `${vhs.title} (${vhs.year})` : chrome.todayTape)}</p>
            <p style="margin:3px 0 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:#475569;">${escapeHtml(vhsDigestBlurb(vhs, chrome.lang === 'it' ? 'it' : 'en'))}</p>
          </td></tr>
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#1d4ed8" style="border-radius:8px;"><a href="${escapeHtml(vhsUrl)}" target="_blank" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(chrome.openVhs)}</a></td></tr></table>
      </td></tr>
    </table>
  </td></tr>` : '';
  const situationsHtml = blocks.situations ? `
  <tr><td class="px" style="padding:22px 24px 0 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;">
      <tr><td style="padding:0;">
        <a href="${escapeHtml(situationsUrl)}" target="_blank"><img src="${escapeHtml(situationSrc)}" width="550" height="309" alt="${escapeHtml(situationAlt)}" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:10px 10px 0 0;background:#e2e8f0;color:#0f172a;font-family:${FONT};font-size:16px;"></a>
      </td></tr>
      <tr><td style="padding:16px 16px 18px 16px;">
        <h2 style="margin:0 0 6px 0;font-family:${FONT};font-size:21px;line-height:1.3;font-weight:800;color:#0f172a;">Real Life Situations</h2>
        <p style="margin:0 0 12px 0;font-family:${FONT};font-size:15px;line-height:1.5;color:#475569;">${escapeHtml(chrome.situationsLead)}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eff6ff;border-radius:8px;margin:0 0 14px 0;">
          <tr><td style="padding:10px 12px;">
            <p style="margin:0 0 2px 0;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#1d4ed8;">${escapeHtml(chrome.todaySituations)}</p>
            <p style="margin:0;font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700;color:#0f172a;">${escapeHtml(titles.join(' · ') || chrome.todayConversations)}</p>
            <p style="margin:3px 0 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:#475569;">${escapeHtml(chrome.situationsNote)}</p>
          </td></tr>
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#1d4ed8" style="border-radius:8px;"><a href="${escapeHtml(situationsUrl)}" target="_blank" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(chrome.openSituations)}</a></td></tr></table>
      </td></tr>
    </table>
  </td></tr>` : '';
  const scoreboardHtml = blocks.scoreboard ? `
  <tr><td class="px" style="padding:22px 24px 6px 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="36" valign="middle"><img src="${escapeHtml(base)}/email/icons/scoreboard.png" width="28" height="28" alt="" style="display:block;border:0;"></td>
      <td valign="middle" style="font-family:${FONT};font-size:21px;font-weight:800;color:#0f172a;">${escapeHtml(chrome.challengeBoard)}</td>
    </tr></table>
    <p style="margin:6px 0 0 0;font-family:${FONT};font-size:15px;line-height:1.5;color:#475569;">${escapeHtml(chrome.challengeRank)}</p>
  </td></tr>
  <tr><td style="padding:4px 20px 0 20px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      ${LEVELS.map((level) => levelCard(level, input.scoreboard[level])).join('')}
    </tr></table>
  </td></tr>
  <tr><td class="px" style="padding:12px 24px 0 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#0f172a" style="border-radius:8px;"><a href="${escapeHtml(boardUrl)}" target="_blank" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(chrome.liveBoard)}</a></td></tr></table></td></tr>
  <tr><td class="px" style="padding:10px 24px ${input.practiceScoreboard ? '8' : '20'}px 24px;font-family:${FONT};font-size:13px;line-height:1.5;color:#475569;">${escapeHtml(chrome.appear)} <a href="${escapeHtml(challengeUrl)}" style="color:#1d4ed8;">${escapeHtml(chrome.playChallenge)}</a>.</td></tr>
  ${input.practiceScoreboard ? `
  <tr><td class="px" style="padding:16px 24px 6px 24px;">
    <p style="margin:0;font-family:${FONT};font-size:18px;font-weight:800;color:#0f172a;">${escapeHtml(chrome.practiceBoard)}</p>
    <p style="margin:6px 0 0 0;font-family:${FONT};font-size:15px;line-height:1.5;color:#475569;">${escapeHtml(chrome.practiceRank)}</p>
  </td></tr>
  <tr><td style="padding:4px 20px 0 20px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      ${LEVELS.map((level) => practiceLevelCard(level, input.practiceScoreboard?.[level] ?? [], chrome.lang === 'it' ? 'it' : 'en')).join('')}
    </tr></table>
  </td></tr>
  <tr><td class="px" style="padding:12px 24px 20px 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#0f172a" style="border-radius:8px;"><a href="${escapeHtml(practiceUrl)}" target="_blank" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(chrome.practiceSee)}</a></td></tr></table></td></tr>` : ''}` : '';
  const html = `<!DOCTYPE html>
<html lang="${chrome.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(subject)} · Daily English Test</title>
<style>
  table { max-width:100% !important; }
  .email-shell { max-width:600px !important; }
  img { max-width:100% !important; height:auto; }
  @media only screen and (max-width: 480px) {
    .stack { display:block !important; width:100% !important; box-sizing:border-box; }
    .px { padding-left:12px !important; padding-right:12px !important; }
    .hero-logo-cell { width:52px !important; }
    .hero-mascot-cell { width:58px !important; }
    .hero-logo { width:48px !important; height:48px !important; }
    .hero-mascot { width:54px !important; }
    .hero-copy { padding-left:8px !important; }
    .hero-title { font-size:16px !important; }
    .hero-sub { font-size:11px !important; white-space:nowrap !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(digestPreheader(blocks, input.uiLocale))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1f5f9">
<tr><td align="center" style="padding:16px 8px;">
<table role="presentation" class="email-shell" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;">
  <tr><td bgcolor="#1d4ed8" class="px" style="background:#1d4ed8;padding:18px 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td class="hero-logo-cell" width="96" valign="middle"><img class="hero-logo" src="${escapeHtml(base)}/email/logo.png" width="88" height="88" alt="Daily English Test" style="display:block;border:0;border-radius:50%;max-width:100%;height:auto;"></td>
      <td class="hero-copy" valign="middle" style="padding-left:14px;">
        <p class="hero-title" style="margin:0;font-family:${FONT};font-size:22px;font-weight:800;color:#ffffff;line-height:1.2;">Daily English Test</p>
        <p class="hero-sub" style="margin:4px 0 0 0;font-family:${FONT};font-size:13px;color:#dbeafe;white-space:nowrap;">${escapeHtml(chrome.hero)} · ${escapeHtml(dateLabel)}</p>
      </td>
      <td class="hero-mascot-cell" width="120" align="right" valign="bottom"><img class="hero-mascot" src="${escapeHtml(base)}/email/cassie-saludo.png" width="110" alt="Cassie, the Daily English Test mascot, waving hi" style="display:block;border:0;max-width:100%;height:auto;"></td>
    </tr></table>
  </td></tr>${tasksHtml}${vhsHtml}${situationsHtml}${scoreboardHtml}
  <tr><td bgcolor="#f8fafc" class="px" style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 24px;font-family:${FONT};font-size:13px;line-height:1.6;color:#475569;">
    <p style="margin:0 0 6px 0;">${escapeHtml(chrome.practiceNote)}</p>
    <p style="margin:0;">${escapeHtml(chrome.receive)} <a href="${escapeHtml(unsub)}" style="color:#1d4ed8;">${escapeHtml(chrome.unsubscribe)}</a> · <a href="${escapeHtml(chooseUrl)}" style="color:#1d4ed8;">${escapeHtml(chrome.choose)}</a> · <a href="${escapeHtml(settingsUrl)}" style="color:#1d4ed8;">${escapeHtml(chrome.managePacks)}</a> · <a href="${escapeHtml(settingsUrl)}" style="color:#1d4ed8;">${escapeHtml(chrome.emailSettings)}</a><br>Daily English Test · <a href="${escapeHtml(homeUrl)}" style="color:#1d4ed8;">dailyenglishtest.es</a></p>
  </td></tr>
</table>
</td></tr></table>
</body>
</html>`;
  const textParts = [`${chrome.hero} · ${dateLabel}`, ''];
  if (blocks.tasks) {
    textParts.push(chrome.packsHeading, packIntro, ...packLines, `${chrome.openPacks}: ${packsUrl}`, '');
  }
  if (blocks.vhs) {
    textParts.push(
      'VHS Video Club',
      vhs ? `${vhs.title} (${vhs.year}). ${vhsDigestBlurb(vhs, chrome.lang === 'it' ? 'it' : 'en')}` : chrome.openTape,
      `${chrome.openVhs}: ${vhsUrl}`,
      '',
    );
  }
  if (blocks.situations) {
    textParts.push(
      'Real Life Situations',
      titles.join(' · ') || chrome.todayConversations,
      `${chrome.openSituations}: ${situationsUrl}`,
      '',
    );
  }
  if (blocks.scoreboard) {
    textParts.push(
      chrome.challengeBoard,
      ...LEVELS.flatMap((level) => scoreboardText(level, input.scoreboard[level])),
      `${chrome.liveBoard}: ${boardUrl}`,
      `${chrome.playChallenge}: ${challengeUrl}`,
      '',
    );
    if (input.practiceScoreboard) {
      textParts.push(
        chrome.practiceBoard,
        ...LEVELS.flatMap((level) => practiceScoreboardText(level, input.practiceScoreboard?.[level] ?? [], chrome.lang === 'it' ? 'it' : 'en')),
        `${chrome.practiceSee}: ${practiceUrl}`,
        '',
      );
    }
  }
  textParts.push(
    chrome.practiceNote,
    `${chrome.unsubscribe}: ${unsub}`,
    `${chrome.choose}: ${chooseUrl}`,
    `${chrome.managePacks}: ${settingsUrl}`,
  );
  return { subject, html, text: textParts.join('\n') };
}

export function digestHtmlBytes(html: string): number {
  return Buffer.byteLength(html, 'utf8');
}

function levelCard(level: ChallengeLevel, rows: readonly DigestScoreRow[]): string {
  const color = level === 'B1' ? '#0f766e' : level === 'B2' ? '#1d4ed8' : '#7c3aed';
  const body = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.map((row, index) => scoreRowHtml(row, index)).join('')}</table>`
    : `<p style="margin:8px 0 6px 0;font-family:${FONT};font-size:13px;line-height:1.4;color:#475569;">No one finished ${level} yesterday</p>`;
  return `<td class="stack" width="33%" valign="top" style="padding:6px 4px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-top:4px solid ${color};border-radius:10px;background:#ffffff;">
      <tr><td style="padding:10px 10px 6px 10px;">
        <p style="margin:0 0 4px 0;"><span style="display:inline-block;background:${color};color:#ffffff;font-family:${FONT};font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;letter-spacing:.5px;">${level}</span></p>
        ${body}
      </td></tr>
    </table>
  </td>`;
}

function scoreRowHtml(row: DigestScoreRow, index: number): string {
  const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉';
  const weight = index === 0 ? '700' : '400';
  return `<tr>
      <td style="padding:5px 0;font-family:${FONT};font-size:15px;width:24px;">${medal}</td>
      <td style="padding:5px 4px;font-family:${FONT};font-size:14px;color:#0f172a;font-weight:${weight};overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(row.alias)}</td>
      <td align="right" style="padding:5px 4px;font-family:${FONT};font-size:14px;color:#0f172a;white-space:nowrap;">${row.percent}%</td>
      <td align="right" style="padding:5px 0 5px 4px;font-family:${FONT};font-size:14px;color:#475569;white-space:nowrap;">${escapeHtml(formatDuration(row.seconds))}</td>
    </tr>`;
}

function scoreboardText(level: ChallengeLevel, rows: readonly DigestScoreRow[]): string[] {
  if (!rows.length) return [level, `No one finished ${level} yesterday`];
  return [level, ...rows.map((row, index) => `${index + 1}. ${row.alias} ${row.percent}% ${formatDuration(row.seconds)}`)];
}

function practiceLevelCard(level: ChallengeLevel, rows: readonly DigestPracticeRow[], locale: 'en' | 'it' = 'en'): string {
  const color = level === 'B1' ? '#0f766e' : level === 'B2' ? '#1d4ed8' : '#7c3aed';
  const empty = locale === 'it' ? `Nessuno ha fatto pratica ${level} ieri` : `No one practised ${level} yesterday`;
  const body = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.map((row, index) => practiceRowHtml(row, index, locale)).join('')}</table>`
    : `<p style="margin:8px 0 6px 0;font-family:${FONT};font-size:13px;line-height:1.4;color:#475569;">${empty}</p>`;
  return `<td class="stack" width="33%" valign="top" style="padding:6px 4px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-top:4px solid ${color};border-radius:10px;background:#ffffff;">
      <tr><td style="padding:10px 10px 6px 10px;">
        <p style="margin:0 0 4px 0;"><span style="display:inline-block;background:${color};color:#ffffff;font-family:${FONT};font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;letter-spacing:.5px;">${level}</span></p>
        ${body}
      </td></tr>
    </table>
  </td>`;
}

function practiceRowHtml(row: DigestPracticeRow, index: number, locale: 'en' | 'it' = 'en'): string {
  const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉';
  const weight = index === 0 ? '700' : '400';
  const doneLabel = locale === 'it'
    ? (row.done === 1 ? '1 esercizio' : `${row.done} esercizi`)
    : (row.done === 1 ? '1 exercise' : `${row.done} exercises`);
  return `<tr>
      <td style="padding:5px 0;font-family:${FONT};font-size:15px;width:24px;">${medal}</td>
      <td style="padding:5px 4px;font-family:${FONT};font-size:14px;color:#0f172a;font-weight:${weight};overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(row.alias)}</td>
      <td align="right" style="padding:5px 4px;font-family:${FONT};font-size:14px;color:#0f172a;white-space:nowrap;">${escapeHtml(doneLabel)}</td>
      <td align="right" style="padding:5px 0 5px 4px;font-family:${FONT};font-size:14px;color:#475569;white-space:nowrap;">${row.percent}%</td>
    </tr>`;
}

function practiceScoreboardText(level: ChallengeLevel, rows: readonly DigestPracticeRow[], locale: 'en' | 'it' = 'en'): string[] {
  if (!rows.length) return [level, locale === 'it' ? `Nessuno ha fatto pratica ${level} ieri` : `No one practised ${level} yesterday`];
  return [level, ...rows.map((row, index) => {
    const count = locale === 'it'
      ? (row.done === 1 ? '1 esercizio' : `${row.done} esercizi`)
      : `${row.done} ${row.done === 1 ? 'exercise' : 'exercises'}`;
    return `${index + 1}. ${row.alias} ${count} ${row.percent}%`;
  })];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function placeAlt(placeId: string): string {
  return SITUATION_CARDS.find((card) => card.id === placeId)?.imageAlt || 'Real Life Situations';
}

export function placeTitle(placeId: string, fallback = ''): string {
  return SITUATION_CARDS.find((card) => card.id === placeId)?.title || fallback;
}

