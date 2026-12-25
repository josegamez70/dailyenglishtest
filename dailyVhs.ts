import {
  VHS_TAPES,
  dialogueText,
  tapeCoverId,
  tapeImageSrc,
  type VhsBuilderItem,
  type VhsGrammarItem,
  type VhsLevel,
  type VhsQuizItem,
  type VhsTape,
  type VhsTurn,
  type VhsWord,
} from './data/vhsTapes.ts';

export const DAILY_VHS_ATTEMPTS = 3;

export const VHS_SHELF_GENRES = [
  'Sci-Fi',
  'Thriller',
  'Mystery',
  'Horror',
  'Comedy',
  'Drama',
  'Action/Adventure',
  'Suspense',
] as const;

export type VhsShelfGenre = (typeof VHS_SHELF_GENRES)[number];

export type DailyVhsAttempt = {
  attempt: number;
  ok: boolean;
  problems: string[];
};

export type VhsShelfCard = {
  id: string;
  title: string;
  year: number;
  genre: string;
  shelf: VhsShelfGenre;
  place: string;
  level: VhsLevel;
  accent: string;
  imageAlt: string;
  coverId: string;
  image: string;
  day?: string;
  source: 'curated' | 'daily';
  label: string;
};

const GENRE_COVER: Record<VhsShelfGenre, string> = {
  'Sci-Fi': 'neon-diner-1994',
  Thriller: 'last-boarding-call',
  Mystery: 'midnight-payphone',
  Horror: 'midnight-payphone',
  Comedy: 'coffee-shop-mix-up',
  Drama: 'boardroom-twist',
  'Action/Adventure': 'last-ferry-home',
  Suspense: 'missing-briefcase',
};

const GENRE_ACCENT: Record<VhsShelfGenre, string> = {
  'Sci-Fi': '#7c3aed',
  Thriller: '#c2410c',
  Mystery: '#1d4ed8',
  Horror: '#4c1d95',
  Comedy: '#b45309',
  Drama: '#9f1239',
  'Action/Adventure': '#0e7490',
  Suspense: '#0f766e',
};

const ARCHIVE_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LEVELS: VhsLevel[] = ['B1', 'B2', 'C1'];
const DAILY_VHS_FRESH_DAYS = 60;

function freshKey(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

function shiftDay(day: string, delta: number): string {
  const match = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return day;
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + delta);
  return new Date(utc).toISOString().slice(0, 10);
}

function mix(value: string): number {
  let hash = 0;
  for (const char of value) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return hash;
}

function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function isMadridDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function dailyVhsTapeId(day: string): string {
  return `daily-${day}`;
}

export function isDailyVhsTapeId(id: string): boolean {
  return /^daily-\d{4}-\d{2}-\d{2}$/.test(id);
}

export function dailyVhsDayFromId(id: string): string {
  return isDailyVhsTapeId(id) ? id.slice(6) : '';
}

/** A generated tape joins the bank on the next Madrid day. */
export function isArchivedDailyVhsDay(day: string, today: string): boolean {
  return isMadridDay(day) && isMadridDay(today) && day < today;
}

export function archiveDayLabel(day: string): string {
  const match = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return day;
  const month = ARCHIVE_MONTHS[Number(match[2]) - 1] ?? match[2];
  return `${Number(match[3])} ${month} ${match[1]}`;
}

export function shelfGenreFor(genre: string): VhsShelfGenre {
  const key = genre.toLowerCase();
  if (/\bsci-?fi|science fiction|retro sci/.test(key)) return 'Sci-Fi';
  if (/\bhorror\b/.test(key)) return 'Horror';
  if (/\bcomedy\b/.test(key)) return 'Comedy';
  if (/\bmystery\b/.test(key)) return 'Mystery';
  if (/\bthriller\b/.test(key)) return 'Thriller';
  if (/\bsuspense\b/.test(key)) return 'Suspense';
  if (/\baction\b|\badventure\b/.test(key)) return 'Action/Adventure';
  if (/\bdrama\b/.test(key)) return 'Drama';
  return 'Drama';
}

export function genreCoverId(genre: string): string {
  return tapeCoverId(GENRE_COVER[shelfGenreFor(genre)]);
}

export function genreAccent(genre: string): string {
  return GENRE_ACCENT[shelfGenreFor(genre)];
}

export function chooseDailyVhsGenre(day: string, recentGenres: readonly string[] = []): VhsShelfGenre {
  const used = new Set(recentGenres.map((item) => shelfGenreFor(item)));
  const open = VHS_SHELF_GENRES.filter((genre) => !used.has(genre));
  const pool = open.length ? open : [...VHS_SHELF_GENRES];
  return pool[mix(`${day}|genre`) % pool.length] ?? 'Thriller';
}

export function chooseDailyVhsLevel(day: string): VhsLevel {
  return LEVELS[mix(`${day}|level`) % LEVELS.length] ?? 'B1';
}

export function dailyAvoidWindow(day: string): string[] {
  const days: string[] = [];
  for (let back = 1; back <= DAILY_VHS_FRESH_DAYS; back += 1) days.push(shiftDay(day, -back));
  return days;
}

export function curatedShelfCard(tape: VhsTape): VhsShelfCard {
  const shelf = shelfGenreFor(tape.genre);
  return {
    id: tape.id,
    title: tape.title,
    year: tape.year,
    genre: tape.genre,
    shelf,
    place: tape.place,
    level: tape.level,
    accent: tape.accent,
    imageAlt: tape.imageAlt,
    coverId: tapeCoverId(tape.id, tape.coverId),
    image: tapeImageSrc(tape.id, tape.coverId),
    source: 'curated',
    label: `${tape.title} · ${tape.level}`,
  };
}

export function dailyShelfCard(tape: VhsTape, day: string): VhsShelfCard {
  const shelf = shelfGenreFor(tape.genre);
  const coverId = tapeCoverId(tape.id, tape.coverId);
  return {
    id: tape.id,
    title: tape.title,
    year: tape.year,
    genre: tape.genre,
    shelf,
    place: tape.place,
    level: tape.level,
    accent: tape.accent || genreAccent(tape.genre),
    imageAlt: tape.imageAlt,
    coverId,
    image: tapeImageSrc(tape.id, coverId),
    day,
    source: 'daily',
    label: `${tape.title} · ${tape.level} · ${archiveDayLabel(day)}`,
  };
}

export function fallbackDailyTape(day: string): VhsTape {
  const tape = VHS_TAPES[mix(`${day}|fallback`) % VHS_TAPES.length] ?? VHS_TAPES[0];
  return tape;
}

function levelOf(value: unknown): VhsLevel | null {
  return value === 'B1' || value === 'B2' || value === 'C1' ? value : null;
}

function parseTurns(raw: unknown): VhsTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 8).flatMap((item, index) => {
    const row = asRecord(item);
    const speaker = clip(row.speaker, 40);
    const line = clip(row.line, 180);
    if (!speaker || !line) return [];
    return [{ speaker, gender: index % 2 === 0 ? 'female' : 'male', line }];
  });
}

function parseQuiz(raw: unknown): VhsQuizItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 4).flatMap((item) => {
    const row = asRecord(item);
    const prompt = clip(row.prompt, 180);
    const optionsRaw = Array.isArray(row.options) ? row.options.map((option) => clip(option, 80)).filter(Boolean) : [];
    const why = clip(row.why, 220);
    const answer = Number(row.answer);
    if (!prompt || optionsRaw.length !== 4 || !why || !Number.isInteger(answer) || answer < 0 || answer > 3) return [];
    if (new Set(optionsRaw.map((option) => option.toLowerCase())).size !== 4) return [];
    return [{ prompt, options: optionsRaw as VhsQuizItem['options'], answer, why }];
  });
}

function parseGrammar(raw: unknown): VhsGrammarItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 3).flatMap((item) => {
    const row = asRecord(item);
    const line = clip(row.line, 180);
    const answer = clip(row.answer, 40);
    const options = Array.isArray(row.options) ? row.options.map((option) => clip(option, 40)).filter(Boolean).slice(0, 4) : [];
    const why = clip(row.why, 220);
    if (!line || !answer || options.length !== 4 || !why) return [];
    if (!options.includes(answer)) return [];
    return [{ line, answer, options, why }];
  });
}

function parseWords(raw: unknown): VhsWord[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 6).flatMap((item) => {
    const row = asRecord(item);
    const term = clip(row.term, 40);
    const meaning = clip(row.meaning, 120);
    const quote = clip(row.quote, 180);
    const note = clip(row.note, 180);
    if (!term || !meaning || !quote || !note) return [];
    return [{ term, meaning, quote, note }];
  });
}

function parseBuilder(raw: unknown): VhsBuilderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 4).flatMap((item) => {
    const row = asRecord(item);
    const prompt = clip(row.prompt, 160);
    const answer = clip(row.answer, 40);
    const options = Array.isArray(row.options) ? row.options.map((option) => clip(option, 40)).filter(Boolean).slice(0, 4) : [];
    if (!prompt || !answer || options.length !== 4 || !options.includes(answer)) return [];
    return [{ prompt, options, answer }];
  });
}

export function dailyVhsProblems(tape: VhsTape, avoidTitles: readonly string[] = []): string[] {
  const problems: string[] = [];
  if (!tape.title) problems.push('title');
  if (avoidTitles.some((title) => freshKey(title) === freshKey(tape.title))) problems.push('repeat title');
  if (tape.turns.length !== 8) problems.push('turns');
  if (tape.turns.some((turn, index) => turn.gender !== (index % 2 === 0 ? 'female' : 'male'))) problems.push('voices');
  if (tape.quiz.length !== 4) problems.push('quiz');
  if (tape.grammar.length !== 3) problems.push('grammar');
  if (tape.words.length < 5 || tape.words.length > 6) problems.push('words');
  if (tape.builder.length !== 4) problems.push('builder');
  const spoken = dialogueText(tape);
  for (const item of tape.grammar) {
    if (!spoken.toLowerCase().includes(item.line.toLowerCase())) problems.push('grammar line');
    if (!item.line.toLowerCase().includes(item.answer.toLowerCase())) problems.push('grammar answer');
  }
  for (const word of tape.words) {
    if (!spoken.toLowerCase().includes(word.term.toLowerCase()) && !word.quote) problems.push(`word ${word.term}`);
  }
  if (tape.year < 1990 || tape.year > 1999) problems.push('year');
  return problems;
}

export function playableVhsTape(raw: unknown, input: {
  day: string;
  genre?: string;
  level?: VhsLevel;
  avoidTitles?: readonly string[];
}): VhsTape | null {
  const root = asRecord(raw);
  const nested = asRecord(root.tape);
  const source = Array.isArray(root.turns) ? root : nested;
  const day = isMadridDay(input.day) ? input.day : '';
  if (!day) return null;
  const genre = clip(source.genre, 40) || clip(input.genre, 40) || 'Drama';
  const shelf = shelfGenreFor(genre);
  const level = levelOf(source.level) || input.level || 'B1';
  const coverId = genreCoverId(genre);
  const tape: VhsTape = {
    id: dailyVhsTapeId(day),
    title: clip(source.title, 60),
    year: Number.isInteger(Number(source.year)) ? Number(source.year) : 1994,
    genre: clip(source.genre, 40) || shelf,
    place: clip(source.place, 40) || 'Night street',
    level,
    accent: clip(source.accent, 20) || genreAccent(genre),
    imageAlt: clip(source.imageAlt, 160) || `A 1990s ${shelf} scene for this Video Club tape.`,
    turns: parseTurns(source.turns),
    quiz: parseQuiz(source.quiz),
    grammar: parseGrammar(source.grammar),
    words: parseWords(source.words),
    builder: parseBuilder(source.builder),
    coverId,
    day,
  };
  if (dailyVhsProblems(tape, input.avoidTitles ?? []).length) return null;
  return tape;
}

export function parseDailyVhs(raw: string, input: {
  day: string;
  genre: VhsShelfGenre;
  level: VhsLevel;
  avoidTitles?: readonly string[];
}): { tape: VhsTape } | { tape: null; problems: string[] } {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return { tape: null, problems: ['json'] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return { tape: null, problems: ['json'] };
  }
  const stamp = (tape: VhsTape): VhsTape => ({
    ...tape,
    genre: input.genre,
    level: input.level,
    coverId: genreCoverId(input.genre),
    accent: genreAccent(input.genre),
  });
  const tape = playableVhsTape(parsed, input);
  if (!tape) {
    const loose = playableVhsTape(parsed, { ...input, avoidTitles: [] });
    return { tape: null, problems: loose ? dailyVhsProblems(stamp(loose), input.avoidTitles ?? []) : ['shape'] };
  }
  return { tape: stamp(tape) };
}

export function dailyVhsPrompt(input: {
  day: string;
  genre: VhsShelfGenre;
  level: VhsLevel;
  avoidTitles: readonly string[];
}): string {
  const tone = input.level === 'C1'
    ? 'Formal, precise English. One sharper plot turn.'
    : input.level === 'B2'
      ? 'Natural English with one problem to solve.'
      : 'Short, clear B1 sentences.';
  const avoided = input.avoidTitles.filter(Boolean).slice(0, 12).map((item) => `- ${item}`).join('\n');
  return `Write one original 1990s VHS Video Club listening tape for an English learner at ${input.level}. ${tone}
The shelf genre is ${input.genre}. Set the scene in one everyday or cinematic place. Use two fictional speakers: a woman first, then a man, alternating for exactly 8 turns.
Return JSON only, with this shape:
{"title":"","year":1994,"genre":"${input.genre}","place":"","level":"${input.level}","imageAlt":"","turns":[{"speaker":"","gender":"female","line":""}],"quiz":[{"prompt":"","options":["","","",""],"answer":0,"why":""}],"grammar":[{"line":"","answer":"","options":["","","",""],"why":""}],"words":[{"term":"","meaning":"","quote":"","note":""}],"builder":[{"prompt":"","options":["","","",""],"answer":""}]}
Use exactly 8 turns, 4 quiz questions, 3 grammar items, 5 or 6 vocabulary words, and 4 builder items. Each quiz item has 4 distinct options and answer as the index of the correct option. Each grammar line must be copied from a spoken turn, and the answer must appear in that line. Each builder prompt must hide the answer with ______. Keep every learner-facing sentence in English. Year must be from 1990 to 1999.
${avoided ? `Do not repeat these titles:\n${avoided}` : ''}`;
}

export async function generateDailyVhs(input: {
  day: string;
  recentGenres?: readonly string[];
  avoidTitles?: readonly string[];
  complete: (prompt: string) => Promise<string>;
  attempts?: number;
}): Promise<{ ok: true; tape: VhsTape; genre: VhsShelfGenre; level: VhsLevel; attempts: DailyVhsAttempt[] } | { ok: false; problems: string[]; attempts: DailyVhsAttempt[] }> {
  const genre = chooseDailyVhsGenre(input.day, input.recentGenres ?? []);
  const level = chooseDailyVhsLevel(input.day);
  const attempts = input.attempts ?? DAILY_VHS_ATTEMPTS;
  const tried: DailyVhsAttempt[] = [];
  let problems: string[] = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let raw = '';
    try {
      raw = await input.complete(dailyVhsPrompt({
        day: input.day,
        genre,
        level,
        avoidTitles: [...(input.avoidTitles ?? []), ...problems],
      }));
    } catch {
      problems = ['model'];
      tried.push({ attempt: attempt + 1, ok: false, problems });
      continue;
    }
    const parsed = parseDailyVhs(raw, {
      day: input.day,
      genre,
      level,
      avoidTitles: input.avoidTitles ?? [],
    });
    if (!parsed.tape) {
      problems = parsed.problems.slice(0, 8);
      tried.push({ attempt: attempt + 1, ok: false, problems });
      continue;
    }
    tried.push({ attempt: attempt + 1, ok: true, problems: [] });
    return { ok: true, tape: parsed.tape, genre, level, attempts: tried };
  }
  return { ok: false, problems, attempts: tried };
}

export function archivedDailyVhs(input: {
  day: string;
  source: string;
  payload: unknown;
  today: string;
}): { tape: VhsTape; card: VhsShelfCard } | null {
  if (input.source !== 'generated') return null;
  if (!isArchivedDailyVhsDay(input.day, input.today)) return null;
  const payload = asRecord(input.payload);
  const tape = playableVhsTape(payload.tape ?? payload, {
    day: input.day,
    genre: clip(payload.genre, 40),
    level: levelOf(payload.level) ?? undefined,
  });
  if (!tape) return null;
  return { tape, card: dailyShelfCard(tape, input.day) };
}

export function groupVhsBank(cards: readonly VhsShelfCard[], level: 'all' | VhsLevel): { genre: VhsShelfGenre; tapes: VhsShelfCard[] }[] {
  const filtered = cards.filter((card) => level === 'all' || card.level === level);
  const seen = new Set<string>();
  const unique = filtered.filter((card) => {
    if (seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  });
  return VHS_SHELF_GENRES.flatMap((genre) => {
    const tapes = unique
      .filter((card) => card.shelf === genre)
      .sort((left, right) => {
        if (left.source !== right.source) return left.source === 'curated' ? -1 : 1;
        if (left.day && right.day && left.day !== right.day) return right.day.localeCompare(left.day);
        return left.title.localeCompare(right.title);
      });
    return tapes.length ? [{ genre, tapes }] : [];
  });
}

export function mergeVhsBank(archived: readonly VhsShelfCard[]): VhsShelfCard[] {
  const curated = VHS_TAPES.map(curatedShelfCard);
  const seen = new Set(curated.map((card) => card.id));
  const extra = archived.filter((card) => {
    if (seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  });
  return [...curated, ...extra];
}
