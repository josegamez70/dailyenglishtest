import { INVENTED_PHRASALS, REAL_PHRASAL_VERBS } from './phrasalVerbs.ts';

export type GrammarLevel = 'B1' | 'B2' | 'C1';
export type GrammarExerciseType = 'blanks' | 'phrasal' | 'order';

export type GrammarRequest = {
  level: GrammarLevel;
  exercise: GrammarExerciseType;
  topic: string;
};

export type GrammarFormat = 'gap' | 'correct' | 'error' | 'transform' | 'order' | 'match';

export type GrammarChoice = {
  kind: 'choice';
  /** Missing means the original gap-fill item. */
  format?: 'gap' | 'correct' | 'error';
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

export type GrammarOrder = {
  kind: 'order';
  format?: 'order';
  prompt: string;
  chunks: string[];
  explanation: string;
  /** Display order. The answer stays in chunks. */
  shown?: string[];
};

export type GrammarRewrite = {
  kind: 'rewrite';
  format: 'transform';
  prompt: string;
  keyword: string;
  correctAnswer: string;
  explanation: string;
};

export type GrammarMatch = {
  kind: 'match';
  format: 'match';
  prompt: string;
  left: string[];
  right: string[];
  explanation: string;
};

export type GrammarItem = GrammarChoice | GrammarOrder | GrammarRewrite | GrammarMatch;

export type GrammarSet = {
  level: GrammarLevel;
  exercise: GrammarExerciseType;
  topic: string;
  title: string;
  items: GrammarItem[];
};

export type GrammarChunk = { id: string; text: string };

export type OrderProgress = {
  placed: string[];
  pool: GrammarChunk[];
};

export type ItemGrade = {
  prompt: string;
  correct: boolean;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
};

export const GRAMMAR_ITEM_COUNT = 6;
/** Keep a generated set when at least this many items pass the checks. */
export const GRAMMAR_MIN_ITEMS = 4;
/** Ask the model for more items than we keep, so filtering can still leave a full set. */
export const GRAMMAR_GENERATION_COUNT = 9;

/** The bottom button on a grammar question. Check first, then Next. */
export function grammarAdvanceLabel(checked: boolean, last: boolean): string {
  if (!checked) return 'Check';
  return last ? 'Check answers' : 'Next';
}

/** Compact line above a grammar question. A blank topic stays Any topic. */
export function grammarTopicLine(level: string, topic: string): string {
  const name = topic.trim() || 'Any topic';
  return `${level} · Topic: ${name}`;
}

export function grammarItemFormat(item: GrammarItem): GrammarFormat {
  if (item.kind === 'order') return 'order';
  if (item.kind === 'match') return 'match';
  if (item.kind === 'rewrite') return 'transform';
  return item.format === 'correct' || item.format === 'error' ? item.format : 'gap';
}

export function grammarFormatLabel(item: GrammarItem): string {
  const format = grammarItemFormat(item);
  if (format === 'correct') return 'Choose the correct sentence';
  if (format === 'error') return 'Fix the mistake';
  if (format === 'transform') return 'Rewrite with a key word';
  if (format === 'match') return 'Match the halves';
  if (format === 'order') return 'Put in order';
  return 'Fill the gap';
}

/** Compare a typed sentence. Case, extra space, and punctuation do not count. */
export function normalizeTypedAnswer(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BLANKS_MIXES: readonly (readonly GrammarFormat[])[] = [
  ['gap', 'correct', 'error', 'transform', 'match', 'gap'],
  ['correct', 'transform', 'gap', 'error', 'match', 'correct'],
  ['error', 'match', 'transform', 'correct', 'gap', 'error'],
];

const PHRASAL_MIXES: readonly (readonly GrammarFormat[])[] = [
  ['gap', 'error', 'correct', 'gap', 'transform', 'correct'],
  ['correct', 'gap', 'error', 'match', 'gap', 'transform'],
  ['gap', 'correct', 'transform', 'error', 'gap', 'match'],
];

const ORDER_MIXES: readonly (readonly GrammarFormat[])[] = [
  ['order', 'match', 'order', 'correct', 'order', 'match'],
  ['order', 'order', 'match', 'error', 'order', 'correct'],
  ['match', 'order', 'correct', 'order', 'match', 'order'],
];

/** The format of each generated item. A new seed rotates the mix so the next set is not the same. */
export function grammarFormatPlan(exercise: GrammarExerciseType, seed: number, count = GRAMMAR_GENERATION_COUNT): GrammarFormat[] {
  const mixes = exercise === 'order' ? ORDER_MIXES : exercise === 'phrasal' ? PHRASAL_MIXES : BLANKS_MIXES;
  const base = mixes[Math.abs(seed) % mixes.length];
  const plan: GrammarFormat[] = [];
  while (plan.length < count) plan.push(base[plan.length % base.length]);
  return plan;
}

export function exerciseLabel(exercise: GrammarExerciseType): string {
  if (exercise === 'phrasal') return 'Phrasal verbs';
  if (exercise === 'order') return 'Put in order';
  return 'Fill in the blanks';
}

export function grammarTitle(exercise: GrammarExerciseType): string {
  return `Grammar: ${exerciseLabel(exercise)}`;
}

export function grammarLevel(value: unknown): GrammarLevel {
  return value === 'B2' || value === 'C1' ? value : 'B1';
}

export function grammarExercise(value: unknown): GrammarExerciseType {
  return value === 'phrasal' || value === 'order' ? value : 'blanks';
}

function oneLine(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function stripChoiceLabel(value: string): string {
  return value.replace(/^\s*(?:\(?[A-Da-d]\)|[A-Da-d][.)])\s+/, '').trim();
}

const GAP = '_____';
const DOUBLED_WORDS = new Set(['that', 'the', 'a', 'an', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'is', 'was', 'are', 'were', 'be']);
const AUXILIARIES = new Set(['is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must', 'to', 'not', "n't"]);
const PRESENT_BE = new Set(['is', 'am', 'are']);
const PAST_BE = new Set(['was', 'were']);
const CLAUSE_BOUNDARY = new Set(['and', 'but', 'or', 'because', 'when', 'while', 'who', 'which', 'that', 'if', 'although', 'though', 'after', 'before', 'so', 'where', 'whose']);
function normalizePromptGap(prompt: string): { prompt: string } | { problem: string } {
  const marked = prompt.replace(/\[(?:blank|gap)\]|\((?:blank|gap)\)|_{3,}/gi, GAP);
  const gaps = marked.split(GAP).length - 1;
  if (gaps === 0) return { problem: 'Each sentence needs one gap written as _____.' };
  if (gaps !== 1) return { problem: 'Each sentence needs exactly one gap, written as _____.' };
  return { prompt: marked.replace(/\s+/g, ' ').trim() };
}

function filledSentence(prompt: string, answer: string): string {
  return prompt.replace(GAP, ` ${answer} `).replace(/\s+/g, ' ').trim();
}

function wordsOf(sentence: string): string[] {
  return sentence.toLowerCase().replace(/[^a-z'\s]/g, ' ').split(/\s+/).filter(Boolean);
}

function hasDoubledFunctionWord(sentence: string): boolean {
  const words = wordsOf(sentence);
  return words.some((word, index) => index > 0 && word === words[index - 1] && DOUBLED_WORDS.has(word));
}

/** "What is needed was..." mixes a present and a past form of be in one clause. */
function hasBareTenseClash(sentence: string): boolean {
  const words = wordsOf(sentence);
  let last: 'present' | 'past' | null = null;
  for (const word of words) {
    if (CLAUSE_BOUNDARY.has(word)) {
      last = null;
      continue;
    }
    const kind = PRESENT_BE.has(word) ? 'present' : PAST_BE.has(word) ? 'past' : null;
    if (!kind) continue;
    if (last && last !== kind) return true;
    last = kind;
  }
  return false;
}

const GAP_ADVERBS = new Set('eventually finally suddenly quickly already just still also never always often usually really almost even then later soon recently previously actually simply'.split(' '));
const OBJECT_PARTICLES = new Set('with for after at into onto from about of without to'.split(' '));
const PAST_CUE = /\b(?:yesterday|ago|last\s+(?:night|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|earlier|previously|afterwards|eventually|finally|subsequently|in\s+(?:19|20)\d{2})\b/i;
const PRESENT_CUE = /\b(?:every\s+day|usually|always|often|nowadays|currently|these\s+days|each\s+(?:day|week|morning)|normally|every\s+morning)\b/i;
const PAST_OF: Record<string, string> = {
  fall: 'fell', bear: 'bore', get: 'got', go: 'went', take: 'took', come: 'came', break: 'broke',
  give: 'gave', make: 'made', bring: 'brought', think: 'thought', catch: 'caught', find: 'found',
  hold: 'held', keep: 'kept', leave: 'left', pay: 'paid', speak: 'spoke', stand: 'stood', write: 'wrote',
  wake: 'woke', wear: 'wore', hang: 'hung', deal: 'dealt', grow: 'grew', draw: 'drew', drive: 'drove',
  throw: 'threw', stick: 'stuck', lay: 'laid', send: 'sent', sell: 'sold', spend: 'spent', build: 'built',
  choose: 'chose', forget: 'forgot', rise: 'rose', shake: 'shook', blow: 'blew', hide: 'hid', light: 'lit',
  mean: 'meant', meet: 'met', shoot: 'shot', teach: 'taught', tell: 'told', understand: 'understood',
  win: 'won', wind: 'wound', beat: 'beat', become: 'became', begin: 'began', eat: 'ate', drink: 'drank',
  fly: 'flew', ride: 'rode', ring: 'rang', sing: 'sang', sink: 'sank', swim: 'swam', freeze: 'froze',
  lose: 'lost', lead: 'led', feed: 'fed', sleep: 'slept', seek: 'sought', fight: 'fought', buy: 'bought',
  put: 'put', cut: 'cut', set: 'set', let: 'let', read: 'read', run: 'ran', see: 'saw', do: 'did',
};
const PARTICIPLE_OF: Record<string, string> = {
  fall: 'fallen', bear: 'borne', go: 'gone', take: 'taken', break: 'broken', give: 'given', write: 'written',
  speak: 'spoken', wake: 'woken', wear: 'worn', choose: 'chosen', forget: 'forgotten', drive: 'driven',
  throw: 'thrown', grow: 'grown', draw: 'drawn', blow: 'blown', hide: 'hidden', fly: 'flown', ride: 'ridden',
  ring: 'rung', sing: 'sung', sink: 'sunk', swim: 'swum', begin: 'begun', drink: 'drunk', shake: 'shaken',
  eat: 'eaten', freeze: 'frozen', rise: 'risen', beat: 'beaten', see: 'seen', do: 'done', get: 'got',
  come: 'come', run: 'run', become: 'become', put: 'put', cut: 'cut', set: 'set', let: 'let', read: 'read',
};

function regularPast(base: string): string {
  if (base.endsWith('e')) return `${base}d`;
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`;
  if (/^[^aeiou]*[aeiou][^aeiou]$/.test(base)) return `${base}${base.slice(-1)}ed`;
  return `${base}ed`;
}

function thirdPerson(base: string): string {
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ies`;
  if (/(?:s|sh|ch|x|z|o)$/.test(base)) return `${base}es`;
  return `${base}s`;
}

function pastOf(base: string): string {
  return PAST_OF[base] ?? regularPast(base);
}

function participleOf(base: string): string {
  return PARTICIPLE_OF[base] ?? PAST_OF[base] ?? regularPast(base);
}

function gapWords(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z'\s]/g, ' ').split(/\s+/).filter(Boolean);
}

function gapSides(prompt: string): { before: string; after: string } {
  const parts = prompt.split('_____');
  return { before: parts[0] ?? '', after: (parts[1] ?? '').replace(/^[\s,;:]+/, '') };
}

function lastLexical(before: string): string {
  const list = gapWords(before);
  while (list.length && (GAP_ADVERBS.has(list[list.length - 1]) || list[list.length - 1] === 'not')) list.pop();
  return list[list.length - 1] ?? '';
}

function subjectPerson(before: string): 'third' | 'plural' | null {
  const list = gapWords(before);
  while (list.length && (GAP_ADVERBS.has(list[list.length - 1]) || list[list.length - 1] === 'not')) list.pop();
  const word = list[list.length - 1] ?? '';
  if (word === 'he' || word === 'she' || word === 'it') return 'third';
  if (word === 'they' || word === 'we' || word === 'you' || word === 'i') return 'plural';
  return null;
}

type VerbForm = 'base' | 'third' | 'past' | 'participle' | 'ing';

function classifyVerb(word: string): { base: string; form: VerbForm } {
  const lower = word.toLowerCase();
  if (PAST_OF[lower] || PHRASAL_BY_VERB.has(lower)) return { base: lower, form: 'base' };
  if (lower.endsWith('ing') && lower.length > 4) {
    const base = verbBases(lower).find((item) => item !== lower) ?? lower;
    return { base, form: 'ing' };
  }
  for (const [base, form] of Object.entries(PARTICIPLE_OF)) {
    if (form === lower && form !== pastOf(base) && form !== base) return { base, form: 'participle' };
  }
  for (const [base, form] of Object.entries(PAST_OF)) {
    if (form === lower && form !== base) return { base, form: 'past' };
  }
  const base = verbBases(lower).find((item) => item !== lower) ?? lower;
  if (base !== lower) {
    if (thirdPerson(base) === lower) return { base, form: 'third' };
    if (pastOf(base) === lower) return { base, form: 'past' };
    if (participleOf(base) === lower) return { base, form: 'participle' };
  }
  return { base: lower, form: 'base' };
}

function governingAux(before: string): string | null {
  const list = gapWords(before);
  const skip = new Set([...GAP_ADVERBS, 'please', 'not', 'i', 'you', 'he', 'she', 'it', 'we', 'they']);
  let index = list.length - 1;
  while (index >= 0 && skip.has(list[index])) index -= 1;
  const word = list[index] ?? '';
  if (['to', 'do', 'does', 'did', 'will', 'would', 'can', 'could', 'should', 'must', 'might', 'may', 'shall', 'had', 'have', 'has', 'having'].includes(word)) {
    return word;
  }
  return null;
}

/** Time words after the gap count only until a new clause, so "money you borrowed last week" does not change "Can you". */
function cueWindow(before: string, after: string): string {
  const sameClause = after.split(/\b(?:that|which|who|whom|whose|where|when|you|he|she|they|we|i)\b/i)[0] ?? '';
  return `${before} ${sameClause}`;
}

function neededVerbForm(before: string, prompt: string): VerbForm | 'third-or-past' | null {
  const aux = governingAux(before);
  if (aux === 'had' || aux === 'have' || aux === 'has' || aux === 'having') return 'participle';
  if (aux) return 'base';
  const { after } = gapSides(prompt);
  const window = cueWindow(before, after);
  const present = PRESENT_CUE.test(window);
  const past = PAST_CUE.test(window) || /^after\b/i.test(prompt.trim());
  if (past && !present) return 'past';
  if (present && !past) return subjectPerson(before) === 'third' ? 'third' : 'base';
  if (subjectPerson(before) === 'third') return 'third-or-past';
  return null;
}

function expectedVerb(base: string, needed: VerbForm | 'third-or-past'): string | null {
  if (needed === 'past' || needed === 'third-or-past') return pastOf(base);
  if (needed === 'participle') return participleOf(base);
  if (needed === 'third') return thirdPerson(base);
  if (needed === 'base') return base;
  return null;
}

function formFits(actualWord: string, needed: VerbForm | 'third-or-past', base: string): boolean {
  const expected = expectedVerb(base, needed);
  if (!expected) return true;
  if (actualWord === expected) return true;
  if (needed === 'third-or-past' && (actualWord === thirdPerson(base) || actualWord === participleOf(base))) return true;
  if (needed === 'participle' && participleOf(base) === base && actualWord === base) return true;
  if (needed === 'past' && pastOf(base) === base && actualWord === base) return true;
  return false;
}

function contentVerb(option: string): { word: string; index: number; words: string[] } | null {
  const words = option.trim().split(/\s+/);
  const index = words.findIndex((word) => !AUXILIARIES.has(word.toLowerCase()));
  if (index < 0) return null;
  return { word: words[index], index, words };
}

function knownPhrasal(bases: string[], rest: string): boolean {
  return bases.some((base) => PHRASAL_BY_VERB.get(base)?.has(rest));
}

const OBJECT_PRONOUNS = new Set(['me', 'you', 'him', 'her', 'it', 'us', 'them']);

/** The object pronoun has to sit between the verb and the particle. "call back you" is not English. */
const SEPARABLE_PHRASALS = new Set([
  'call back', 'call off', 'call up', 'call in', 'call out',
  'pick up', 'pick out',
  'put on', 'put off', 'put away', 'put out', 'put back', 'put down',
  'turn on', 'turn off', 'turn up', 'turn down', 'turn over',
  'take off', 'take back', 'take out', 'take away', 'take down',
  'give back', 'give away', 'give up', 'give out',
  'bring back', 'bring up', 'bring in',
  'hand in', 'hand out', 'hand back', 'hand over',
  'fill in', 'fill out', 'write down', 'throw away', 'try on',
  'work out', 'figure out', 'point out',
  'make up', 'set up', 'drop off', 'let down',
  'wake up', 'hang up', 'look up',
]);

function pronounAfterSeparable(item: GrammarChoice): string | null {
  const next = gapWords(gapSides(item.prompt).after)[0] ?? '';
  if (!OBJECT_PRONOUNS.has(next)) return null;
  const phrase = canonicalPhrasal(item.correctAnswer);
  if (!phrase || !SEPARABLE_PHRASALS.has(phrase)) return null;
  const [verb, particle] = phrase.split(' ');
  return `A separable phrasal verb cannot put its particle after a pronoun. "${verb} ${particle} ${next}" is ungrammatical. Use "${verb} ${next} ${particle}", or a noun object.`;
}

/** The correct option must fit the gap: tense, person, and the words already around it. */
export function grammarChoiceGapProblem(item: GrammarChoice, exercise: GrammarExerciseType): string | null {
  const { before, after } = gapSides(item.prompt);
  const next = gapWords(after)[0] ?? '';
  const pronoun = pronounAfterSeparable(item);
  if (pronoun) return pronoun;
  const correctWords = normalizedOption(item.correctAnswer).split(' ').filter(Boolean);
  if (!correctWords.length) return null;
  const last = correctWords[correctWords.length - 1];
  if (next && last === next) {
    return 'The answer repeats a word that is already written after the gap.';
  }
  if (exercise === 'phrasal' && next && PARTICLES.has(next)) {
    const core = phrasalCore(item.correctAnswer);
    if (core && core.rest.split(' ').includes(next)) {
      return 'The answer includes a particle that is already written after the gap.';
    }
    if (OBJECT_PARTICLES.has(last) && correctWords.length >= 3) {
      const shorter = correctWords.slice(0, -1).join(' ');
      const stripped = phrasalCore(shorter);
      const extraParticle = Boolean(stripped && knownPhrasal(stripped.bases, stripped.rest));
      const combined = `${core?.rest ?? ''} ${next}`.trim();
      const continues = Boolean(core && knownPhrasal(core.bases, combined));
      if (extraParticle && !continues) {
        return 'The answer does not fit before the next word. Keep only the particles that belong in the gap.';
      }
    }
  }
  const verb = contentVerb(item.correctAnswer);
  const needed = exercise === 'phrasal' ? neededVerbForm(before, item.prompt) : null;
  if (verb && needed) {
    const info = classifyVerb(verb.word);
    const known = info.form !== 'base' || Boolean(PAST_OF[info.base] || PHRASAL_BY_VERB.has(info.base));
    if (known && !formFits(verb.word.toLowerCase(), needed, info.base)) {
      return 'The answer is the wrong tense or person for this gap. Inflect it so the full sentence is grammatical.';
    }
  }
  if (verb && subjectPerson(before) === 'plural' && classifyVerb(verb.word).form === 'third') {
    return 'The answer does not agree with the subject.';
  }
  return null;
}

function canInflectVerb(word: string): boolean {
  const info = classifyVerb(word);
  if (info.form !== 'base') return true;
  return Boolean(PAST_OF[info.base] || PHRASAL_BY_VERB.has(info.base));
}

function inflectPhrase(option: string, form: VerbForm): string | null {
  const found = contentVerb(option);
  if (!found) return option;
  if (!canInflectVerb(found.word)) return null;
  const info = classifyVerb(found.word);
  const next = form === 'past'
    ? pastOf(info.base)
    : form === 'participle'
      ? participleOf(info.base)
      : form === 'third'
        ? thirdPerson(info.base)
        : form === 'base'
          ? info.base
          : null;
  if (!next) return null;
  const words = found.words.slice();
  words[found.index] = next;
  return words.join(' ');
}

function stripBlockingParticle(option: string): string {
  const words = option.trim().split(/\s+/);
  const last = words[words.length - 1]?.toLowerCase() ?? '';
  if (words.length >= 3 && OBJECT_PARTICLES.has(last)) return words.slice(0, -1).join(' ');
  return option;
}

/**
 * A mechanical fix when the verb form or a leftover particle is the only problem.
 * Returns null when the item still would not fit, so generation can try again.
 */
export function reviewGrammarItems(exercise: GrammarExerciseType, items: GrammarItem[]): {
  action: 'keep' | 'repair' | 'retire';
  items: GrammarItem[];
  flagged: { prompt: string; answer: string; problem: string; after: string | null }[];
} {
  if (exercise === 'order') return { action: 'keep', items, flagged: [] };
  const flagged: { prompt: string; answer: string; problem: string; after: string | null }[] = [];
  const next = items.map((item) => {
    if (item.kind !== 'choice' || grammarItemFormat(item) !== 'gap') return item;
    const problem = grammarChoiceGapProblem(item, exercise);
    if (!problem) return item;
    const repaired = repairGrammarChoice(item, exercise);
    const stillBad = !repaired || choiceQualityProblem(repaired, exercise);
    flagged.push({
      prompt: item.prompt,
      answer: item.correctAnswer,
      problem,
      after: stillBad || !repaired ? null : repaired.correctAnswer,
    });
    return stillBad || !repaired ? item : repaired;
  });
  if (flagged.some((row) => !row.after)) return { action: 'retire', items, flagged };
  if (flagged.length) return { action: 'repair', items: next, flagged };
  return { action: 'keep', items, flagged };
}

export function repairGrammarChoice(item: GrammarChoice, exercise: GrammarExerciseType): GrammarChoice | null {
  if (!grammarChoiceGapProblem(item, exercise)) return item;
  const { before, after } = gapSides(item.prompt);
  const next = gapWords(after)[0] ?? '';
  let prompt = item.prompt;
  let options = item.options.slice();
  let correct = item.correctAnswer;
  const answerWords = normalizedOption(correct).split(' ').filter(Boolean);
  if (next && answerWords.at(-1) === next && !(exercise === 'phrasal' && PARTICLES.has(next))) {
    const strippedAfter = after.replace(/^\s*[A-Za-z']+\b/, '').replace(/^\s+/, '');
    prompt = `${before}_____${strippedAfter ? ` ${strippedAfter}` : ''}`;
    const candidate: GrammarChoice = { ...item, prompt };
    if (!grammarChoiceGapProblem(candidate, exercise)) return candidate;
  }
  const last = normalizedOption(correct).split(' ').filter(Boolean).at(-1) ?? '';
  if (exercise === 'phrasal' && next && PARTICLES.has(next) && OBJECT_PARTICLES.has(last)) {
    const stripped = stripBlockingParticle(correct);
    if (stripped.toLowerCase() === correct.toLowerCase()) return null;
    options = options.map((option) => option.toLowerCase() === correct.toLowerCase() ? stripped : option);
    correct = stripped;
    if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) return null;
  }
  const needed = neededVerbForm(before, item.prompt);
  const target: VerbForm | null = needed === 'third-or-past' ? 'third' : needed;
  if (target && target !== 'ing') {
    const inflected = options.map((option) => inflectPhrase(option, target));
    if (inflected.some((option) => !option)) return null;
    const nextOptions = inflected as string[];
    if (new Set(nextOptions.map((option) => option.toLowerCase())).size !== nextOptions.length) return null;
    const inflectedCorrect = inflectPhrase(correct, target);
    if (!inflectedCorrect || !nextOptions.some((option) => option.toLowerCase() === inflectedCorrect.toLowerCase())) return null;
    options = nextOptions;
    correct = inflectedCorrect;
  }
  const repaired: GrammarChoice = {
    ...item,
    prompt,
    options,
    correctAnswer: options.find((option) => option.toLowerCase() === correct.toLowerCase()) ?? correct,
  };
  if (grammarChoiceGapProblem(repaired, exercise)) return null;
  if (exercise === 'phrasal' && (phrasalGroupProblem(repaired.options) || competingOptionsProblem(repaired.options))) return null;
  if (exercise === 'blanks' && (ambiguousBlank(repaired) || competingOptionsProblem(repaired.options))) return null;
  return repaired;
}

function choiceQualityProblem(item: GrammarChoice, exercise: GrammarExerciseType): string | null {
  const filled = filledSentence(item.prompt, item.correctAnswer);
  if (hasDoubledFunctionWord(filled)) {
    return 'Filling the gap repeats a word. The sentence must sound natural with the answer in it.';
  }
  if (hasBareTenseClash(filled)) {
    return 'The sentence mixes present and past, such as "is" and "was". Use one natural tense.';
  }
  const gap = grammarChoiceGapProblem(item, exercise);
  if (gap) return gap;
  if (exercise === 'phrasal') {
    const grouped = phrasalGroupProblem(item.options);
    if (grouped) return grouped;
    const competing = competingOptionsProblem(item.options);
    if (competing) return competing;
  }
  if (exercise === 'blanks') {
    const competing = competingOptionsProblem(item.options);
    if (competing) return competing;
  }
  if (exercise === 'blanks' && ambiguousBlank(item)) {
    return 'More than one option can be correct here. Change the sentence so only one option fits.';
  }
  return null;
}

const DEGREE_ADVERBS = new Set(['somewhat', 'slightly', 'rather', 'fairly', 'quite', 'pretty', 'a bit', 'a little']);

function optionVerb(option: string): string {
  const words = normalizedOption(option).split(' ').filter(Boolean);
  let index = 0;
  while (index < words.length && AUXILIARIES.has(words[index])) index += 1;
  return words[index] ?? '';
}

const PARTICLES = new Set(`
up down on off in out over under away back through around round about along across by for with to into onto
apart forward ahead aside together upon after against of from at aback forth without home rid
`.split(/\s+/).filter(Boolean));

const PHRASAL_BY_VERB = new Map<string, Set<string>>();
for (const phrase of REAL_PHRASAL_VERBS) {
  const [verb, ...rest] = phrase.split(' ');
  if (!verb || rest.length === 0) continue;
  const particles = PHRASAL_BY_VERB.get(verb) ?? new Set<string>();
  particles.add(rest.join(' '));
  PHRASAL_BY_VERB.set(verb, particles);
}
const INVENTED_PHRASAL_SET = new Set(INVENTED_PHRASALS);

export const REAL_PHRASAL_COUNT = new Set(REAL_PHRASAL_VERBS).size;

export const BASIC_PHRASALS = new Set(`
get up, look for, turn off, turn on, give up, look after, put on, put off, pick up, find out, come back, go out,
wake up, get in, get on, get off, take off, put away, look up, go back, come in, come on, check in, check out,
fill in, fill out, drop off, hand in, grow up, end up, show up, sit down, stand up, turn up, put out, give back,
give in, call back, hang up, come out, go away, get out, put back, take out, wake up
`.split(',').map((item) => item.trim()).filter(Boolean));

// Upper-intermediate band. Scoring prefers these at B2, and the variation note samples them.
// Keep this set out of BASIC_PHRASALS and out of C1_PHRASALS.
export const B2_PHRASALS = new Set(`
get over, come up with, put up with, run out of, turn down, carry out, come across, look into, get away with,
make up for, break down, call off, fall through, point out, rule out, take over, figure out, bring up, set up,
work out, look forward to, come down to, run into, go through, catch up with, do away with, fall back on,
account for, back up, break off, break out, break up, bring out, build up, bump into, call for, carry on,
cut down, cut down on, deal with, do without, drop out, fall out, get by, get on with, get rid of, get through,
give away, go through with, hold up, keep up, let down, make out, make up, put together, run over, set out,
sort out, stand for, take after, take up, tell off, turn out, wear off,
allow for, break through, brush up, call on, catch on, catch up on, check up on, come about, come out with,
come up against, count on, cover up, cut back on, dawn on, die out, draw up, face up to, fall apart, fall behind,
fall for, follow up, get across, get ahead, get along with, get around to, get at, get down to, get out of,
go along with, go back on, go into, go over, go without, grow out of, hand over, hold back, keep up with,
lay off, leave out, live up to, look down on, look up to, miss out on, mix up, own up, pay back, pay off,
pick on, pull off, pull through, put aside, put forward, see to, settle for, stand out, stand up for, stick to,
sum up, take in, take on, talk into, think over, try out, work on, wrap up
`.split(',').map((item) => item.trim()).filter(Boolean));

// Advanced band. Scoring prefers these at C1, and the variation note samples whole groups.
// Every verb has at least three real particles, so an item can be built without inventing one.
// Keep this set out of BASIC_PHRASALS and out of B2_PHRASALS.
export const C1_PHRASALS = new Set(`
bring about, bring off, bring around, bring forth,
play down, play along, play off, play up,
boil down to, boil over, boil down, boil up,
brush aside, brush off, brush up on,
hammer out, hammer away, hammer home,
write off, write up, write out, write in,
weigh up, weigh in, weigh on, weigh down,
run up against, run through, run across, run off with,
come down with, come apart, come forward, come upon,
look back on, look upon, look ahead, look out for,
take aback, take to, take apart, take out on,
turn against, turn away, turn in, turn over,
put through, put across, put down to, put in for,
set about, set forth, set back, set apart,
make off with, make for, make over, make away with,
hold out for, hold on to, hold against, hold off,
keep from, keep at, keep to, keep off,
pull together, pull apart, pull ahead, pull away,
pass off, pass over, pass up, pass for,
stick with, stick by, stick up for, stick at,
call upon, call up, call in, call out,
fall out with, fall back, fall over, fall in,
draw on, draw out, draw into, draw back,
live down, live through, live off, live with,
stand up to, stand in for, stand by, stand down,
work through, work up, work off, work up to,
hand down, hand out, hand back,
see through, see off, see out,
carry through, carry off, carry over, carry away,
break away, break into, break out of, break in,
talk out of, talk round, talk down to, talk over,
lay out, lay into, lay down, lay up,
bear with, bear out, bear down on, bear up,
back down, back out, back away, back off,
think through, think up, think back, think ahead,
settle on, settle up, settle down, settle in
`.split(',').map((item) => item.trim()).filter(Boolean));

function verbBases(token: string): string[] {
  const word = token.toLowerCase();
  const bases = new Set<string>([word]);
  const irregular: Record<string, string> = {
    got: 'get', gotten: 'get', gets: 'get', getting: 'get',
    went: 'go', goes: 'go', going: 'go', gone: 'go',
    took: 'take', takes: 'take', taking: 'take', taken: 'take',
    came: 'come', comes: 'come', coming: 'come',
    ran: 'run', runs: 'run', running: 'run',
    broke: 'break', breaks: 'break', breaking: 'break', broken: 'break',
    gave: 'give', gives: 'give', giving: 'give', given: 'give',
    made: 'make', makes: 'make', making: 'make',
    puts: 'put', putting: 'put',
    brought: 'bring', brings: 'bring', bringing: 'bring',
    thought: 'think', thinks: 'think', thinking: 'think',
    caught: 'catch', catches: 'catch', catching: 'catch',
    fell: 'fall', falls: 'fall', falling: 'fall', fallen: 'fall',
    found: 'find', finds: 'find', finding: 'find',
    held: 'hold', holds: 'hold', holding: 'hold',
    kept: 'keep', keeps: 'keep', keeping: 'keep',
    left: 'leave', leaves: 'leave', leaving: 'leave',
    paid: 'pay', pays: 'pay', paying: 'pay',
    spoke: 'speak', spoken: 'speak', speaks: 'speak', speaking: 'speak',
    stood: 'stand', stands: 'stand', standing: 'stand',
    wrote: 'write', written: 'write', writes: 'write', writing: 'write',
    woke: 'wake', woken: 'wake', wakes: 'wake', waking: 'wake',
    wore: 'wear', worn: 'wear', wears: 'wear', wearing: 'wear',
    hung: 'hang', hangs: 'hang', hanging: 'hang',
    dealt: 'deal', deals: 'deal', dealing: 'deal',
    grew: 'grow', grown: 'grow', grows: 'grow', growing: 'grow',
    drew: 'draw', drawn: 'draw', draws: 'draw', drawing: 'draw',
    drove: 'drive', driven: 'drive', drives: 'drive', driving: 'drive',
    threw: 'throw', thrown: 'throw', throws: 'throw', throwing: 'throw',
    stuck: 'stick', sticks: 'stick', sticking: 'stick',
    laid: 'lay', lays: 'lay', laying: 'lay',
    sent: 'send', sends: 'send', sending: 'send',
    sold: 'sell', sells: 'sell', selling: 'sell',
    spent: 'spend', spends: 'spend', spending: 'spend',
    built: 'build', builds: 'build', building: 'build',
    chose: 'choose', chosen: 'choose', chooses: 'choose', choosing: 'choose',
    forgot: 'forget', forgotten: 'forget', forgets: 'forget', forgetting: 'forget',
    rose: 'rise', risen: 'rise', rises: 'rise', rising: 'rise',
    shook: 'shake', shaken: 'shake', shakes: 'shake', shaking: 'shake',
    blew: 'blow', blown: 'blow', blows: 'blow', blowing: 'blow',
    hid: 'hide', hidden: 'hide', hides: 'hide', hiding: 'hide',
    lit: 'light', lighted: 'light', lights: 'light', lighting: 'light',
    meant: 'mean', means: 'mean', meaning: 'mean',
    met: 'meet', meets: 'meet', meeting: 'meet',
    shot: 'shoot', shoots: 'shoot', shooting: 'shoot',
    taught: 'teach', teaches: 'teach', teaching: 'teach',
    told: 'tell', tells: 'tell', telling: 'tell',
    understood: 'understand', understands: 'understand', understanding: 'understand',
    won: 'win', wins: 'win', winning: 'win',
    wound: 'wind', winds: 'wind', winding: 'wind',
    beat: 'beat', beaten: 'beat', beats: 'beat', beating: 'beat',
    became: 'become', becomes: 'become', becoming: 'become',
    began: 'begin', begun: 'begin', begins: 'begin', beginning: 'begin',
    ate: 'eat', eaten: 'eat', eats: 'eat', eating: 'eat',
    drank: 'drink', drunk: 'drink', drinks: 'drink', drinking: 'drink',
    flew: 'fly', flown: 'fly', flies: 'fly', flying: 'fly',
    rode: 'ride', ridden: 'ride', rides: 'ride', riding: 'ride',
    rang: 'ring', rung: 'ring', rings: 'ring', ringing: 'ring',
    sang: 'sing', sung: 'sing', sings: 'sing', singing: 'sing',
    sank: 'sink', sunk: 'sink', sinks: 'sink', sinking: 'sink',
    swam: 'swim', swum: 'swim', swims: 'swim', swimming: 'swim',
    froze: 'freeze', frozen: 'freeze', freezes: 'freeze', freezing: 'freeze',
    lost: 'lose', loses: 'lose', losing: 'lose',
    led: 'lead', leads: 'lead', leading: 'lead',
    fed: 'feed', feeds: 'feed', feeding: 'feed',
    slept: 'sleep', sleeps: 'sleep', sleeping: 'sleep',
    sought: 'seek', seeks: 'seek', seeking: 'seek',
    fought: 'fight', fights: 'fight', fighting: 'fight',
    bought: 'buy', buys: 'buy', buying: 'buy',
    cut: 'cut', cuts: 'cut', cutting: 'cut',
    set: 'set', sets: 'set', setting: 'set',
    let: 'let', lets: 'let', letting: 'let',
    read: 'read', reads: 'read', reading: 'read',
    bore: 'bear', borne: 'bear', bears: 'bear', bearing: 'bear',
  };
  if (irregular[word]) bases.add(irregular[word]);
  if (word.endsWith('ing') && word.length > 4) {
    const stem = word.slice(0, -3);
    bases.add(stem);
    bases.add(`${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) bases.add(stem.slice(0, -1));
  }
  if (word.endsWith('ed') && word.length > 3) bases.add(word.slice(0, -2));
  if (word.endsWith('es') && word.length > 3) bases.add(word.slice(0, -2));
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) bases.add(word.slice(0, -1));
  return [...bases];
}

function phrasalCore(option: string): { bases: string[]; rest: string } | null {
  const words = wordsOf(option);
  let start = 0;
  while (start < words.length && AUXILIARIES.has(words[start])) start += 1;
  const core = words.slice(start);
  if (core.length < 2) return null;
  return { bases: verbBases(core[0]), rest: core.slice(1).join(' ') };
}

function canonicalPhrasal(option: string): string {
  const core = phrasalCore(option);
  if (!core) return '';
  for (const verb of core.bases) {
    if (PHRASAL_BY_VERB.get(verb)?.has(core.rest)) return `${verb} ${core.rest}`;
  }
  return `${core.bases[0] ?? ''} ${core.rest}`.trim();
}

function isRealPhrasal(option: string): boolean {
  const core = phrasalCore(option);
  if (!core) return false;
  if (core.bases.some((verb) => INVENTED_PHRASAL_SET.has(`${verb} ${core.rest}`))) return false;
  if (core.bases.some((verb) => PHRASAL_BY_VERB.get(verb)?.has(core.rest))) return true;
  // A listed verb only takes the particles we know. "gloss up" is not "gloss over".
  if (core.bases.some((verb) => PHRASAL_BY_VERB.has(verb))) return false;
  return core.rest.split(' ').every((part) => PARTICLES.has(part));
}

function competingOptionsProblem(options: string[]): string | null {
  const stems = options.map((option) => normalizedOption(option)
    .replace(/\bgave\b/g, 'give')
    .replace(/\bmade\b/g, 'make')
    .replace(/\bgot\b/g, 'get'));
  const pairs: readonly [string, string][] = [
    ['give up', 'give in'],
    ['make off with', 'make away with'],
    ['make off', 'make away'],
  ];
  for (const [left, right] of pairs) {
    const has = (phrase: string) => stems.some((stem) => stem === phrase || stem.startsWith(`${phrase} `));
    if (has(left) && has(right)) {
      return 'Two options can both be correct, such as gave up and gave in, or make off with and make away with. Keep only one.';
    }
  }
  return null;
}

function phrasalGroupProblem(options: string[]): string | null {
  if (options.some((option) => !option.includes(' ') || !isRealPhrasal(option))) {
    return 'Every option must be a real phrasal verb, such as "put off" or "gloss over". Do not invent one like "gloss up" or "dream off", and do not use a single-word verb.';
  }
  const counts = new Map<string, number>();
  for (const verb of options.map(optionVerb)) counts.set(verb, (counts.get(verb) ?? 0) + 1);
  const most = Math.max(...counts.values());
  const others = options.length - most;
  if (most >= 3 || (most >= 2 && others >= 2)) return null;
  return 'Use at least three options with the same verb and different real particles, or two with the same verb plus two other real phrasal verbs.';
}

function itemScore(item: GrammarItem, request: GrammarRequest): number {
  if (request.exercise !== 'phrasal' || item.kind !== 'choice') return 0;
  const phrase = canonicalPhrasal(item.correctAnswer);
  const basic = BASIC_PHRASALS.has(phrase);
  const upper = B2_PHRASALS.has(phrase);
  const advanced = C1_PHRASALS.has(phrase);
  if (request.level === 'C1') {
    if (advanced) return 2;
    if (upper) return 1;
    if (basic) return -2;
    return 0;
  }
  if (request.level === 'B2') {
    if (upper) return 2;
    if (advanced) return 1;
    if (basic) return -1;
    return 0;
  }
  if (basic) return 1;
  if (advanced) return -1;
  return 0;
}

function mainPhrasalVerb(options: string[]): string {
  const counts = new Map<string, number>();
  for (const verb of options.map(optionVerb)) counts.set(verb, (counts.get(verb) ?? 0) + 1);
  // When two verbs are equally common, the name decides. Option order must not matter, because the choices are shuffled.
  return [...counts.entries()].sort((left, right) => (
    right[1] - left[1] || (left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0)
  ))[0]?.[0] ?? '';
}

function mostAreDegreeAdverbs(options: string[]): boolean {
  const hits = options.filter((option) => DEGREE_ADVERBS.has(normalizedOption(option))).length;
  return hits >= 3;
}

function hasWillAndGoingTo(options: string[]): boolean {
  const texts = options.map(normalizedOption);
  const will = texts.some((text) => text === 'will' || text.startsWith('will '));
  const goingTo = texts.some((text) => /\b(?:am|is|are) going to\b/.test(text) || text === 'going to' || text.startsWith('going to '));
  return will && goingTo;
}

const MODAL_PERFECTS = ['might have', 'could have', 'should have', 'ought to have'];

function normalizedOption(option: string): string {
  return option.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function modalPerfectCount(options: string[]): number {
  return options.filter((option) => {
    const text = normalizedOption(option);
    return MODAL_PERFECTS.some((modal) => text === modal || text.startsWith(`${modal} `));
  }).length;
}

function hasModalDisambiguator(prompt: string): boolean {
  return /supposed to|required|no other possibility|the only possibility|it was impossible|it is impossible/i.test(prompt);
}

function tooManyCleftRelatives(prompt: string, options: string[]): boolean {
  if (!/^it (?:was|is)\b/i.test(prompt.trim())) return false;
  const relatives = new Set(
    options.map((option) => normalizedOption(option)).filter((option) => option === 'that' || option === 'which' || option === 'who'),
  );
  return relatives.size >= 2;
}

function suggestBothShapes(prompt: string, options: string[]): boolean {
  if (!/\b(?:suggest(?:ed|s|ing)?|recommend(?:ed|s|ing)?|insist(?:ed|s|ing)?)\b/i.test(prompt)) return false;
  const gerund = options.some((option) => /^[a-z]+ing$/i.test(option.trim()));
  const clause = options.some((option) => /^(?:that|we|i|you|they|he|she)\b/i.test(option.trim()));
  return gerund && clause;
}

function ambiguousBlank(item: GrammarChoice): boolean {
  if (suggestBothShapes(item.prompt, item.options)) return true;
  if (tooManyCleftRelatives(item.prompt, item.options)) return true;
  if (modalPerfectCount(item.options) >= 2 && !hasModalDisambiguator(item.prompt)) return true;
  if (mostAreDegreeAdverbs(item.options)) return true;
  if (hasWillAndGoingTo(item.options)) return true;
  return false;
}

function orderWordCount(text: string): number {
  return text.replace(/[^\p{L}\p{N}’'-]+/gu, ' ').trim().split(/\s+/).filter(Boolean).length;
}

function orderLastWord(chunk: string): string {
  return chunk.replace(/[.!?,;:]+$/g, '').trim().split(/\s+/).pop()?.toLowerCase().replace(/[^a-z'’-]/g, '') ?? '';
}

/** A part that ends in a noun can host a which-clause. Verbs and pronouns cannot. */
function endsWithNoun(chunk: string): boolean {
  const word = orderLastWord(chunk);
  if (!word) return false;
  if (/^(?:it|him|her|them|me|us|you|he|she|they|we|i)$/.test(word)) return false;
  if (/(?:ed|ing|ly)$/.test(word)) return false;
  if (/^(?:explain|demand|support|meet|begin|change|check|reject|finish|leave|say|ask|tell|make|go|come|be|do|see|have|had|was|were|is|are)$/.test(word)) return false;
  return true;
}

function isMovableAdjunct(chunk: string): boolean {
  return /^(?:before|after|until|unless|although|though|even though|while|when|once|if|without|despite|during)\b/i.test(chunk.trim());
}

/**
 * C1 order items are one longer sentence. Reject a part that could sit in a second place:
 * a which-clause with two noun hosts, two adjuncts that can swap, or a fronted clause
 * that could also end the sentence.
 */
function c1OrderProblem(chunks: string[]): string | null {
  if (chunks.length < 5 || chunks.length > 6) return 'C1 put-in-order items need 5 or 6 parts.';
  const words = orderWordCount(chunks.join(' '));
  // The prompt asks for 20 to 28. A few words over still counts, so a good sentence is not thrown away.
  if (words < 20 || words > 40) return 'C1 put-in-order items need about 20 to 28 words.';
  if (chunks.some((chunk) => orderWordCount(chunk) < 3)) return 'Each C1 part needs at least 3 words.';
  if (chunks.slice(0, -1).some((chunk) => /[.!?]/.test(chunk))) {
    return 'A C1 item is one sentence. Only the last part ends with . ! or ?';
  }
  const relative = chunks.findIndex((chunk) => /^(?:which|who|whom|whose)\b/i.test(chunk.trim()));
  if (relative === 0) return 'A which or who part cannot come first.';
  if (relative > 0) {
    const host = chunks[relative - 1] ?? '';
    if (!/,$/.test(host.trim()) || !endsWithNoun(host)) {
      return 'A which or who part must follow the only part that ends with a comma and a noun.';
    }
    if (chunks.some((chunk, index) => index !== chunks.length - 1 && index !== relative - 1 && index !== relative && endsWithNoun(chunk))) {
      return 'A which or who part could follow another noun, so another order would also be correct.';
    }
  }
  const notOnly = chunks.findIndex((chunk) => /\bnot only\b/i.test(chunk));
  const but = chunks.findIndex((chunk) => /^but\b/i.test(chunk.trim()));
  if (notOnly >= 0 && (but < 0 || but < notOnly)) return 'Not only must come before but, or the parts could be rearranged.';
  for (let index = 0; index < chunks.length - 1; index += 1) {
    if (isMovableAdjunct(chunks[index]) && isMovableAdjunct(chunks[index + 1])) {
      return 'Two parts could swap and still make sense.';
    }
  }
  if (isMovableAdjunct(chunks[0]) && !/^(?:which|who|whom|whose)\b/i.test(chunks[1]?.trim() ?? '')) {
    return 'A fronted clause could also go at the end, so the order is not the only one.';
  }
  if (/^(?:hardly|scarcely|barely|no sooner)\b/i.test(chunks[0]?.trim() ?? '')) {
    const pair = chunks.findIndex((chunk) => /^(?:when|than)\b/i.test(chunk.trim()));
    if (pair <= 0) return 'Hardly or No sooner must be followed by when or than.';
  }
  return null;
}

function orderQualityProblem(item: GrammarOrder, level: GrammarLevel): string | null {
  const paragraph = item.chunks.join(' ').replace(/\s+/g, ' ').trim();
  if (!/[.!?]$/.test(paragraph)) return 'The last part must end with . ! or ?';
  if (level === 'C1') return c1OrderProblem(item.chunks);
  if (item.chunks.some((chunk) => chunk.split(/\s+/).filter(Boolean).length < 3)) {
    return 'At B1 and B2 each part must be a sentence or clause, not a short phrase that could move.';
  }
  if (level === 'B1' && item.chunks.some(isLooseFragment)) {
    return 'At B1 each part must be a full sentence. Do not use a fragment such as "until the crust was golden brown".';
  }
  return null;
}

function isLooseFragment(chunk: string): boolean {
  const text = chunk.trim();
  if (!/^[A-Z]/.test(text) || !/[.!?]$/.test(text)) return true;
  if (text.includes(',')) return false;
  return /^(?:until|before|after|when|while|if|because|although|unless|once)\s+(?!that\b)/i.test(text);
}

function readRawItems(raw: unknown): unknown[] | null {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return null;
  const items = (raw as { items?: unknown }).items;
  return Array.isArray(items) ? items : null;
}

function validateChoice(raw: Record<string, unknown>, exercise: GrammarExerciseType): { ok: true; item: GrammarChoice } | { ok: false; problem: string } {
  const prompt = normalizePromptGap(oneLine(raw.prompt));
  if ('problem' in prompt) return { ok: false, problem: prompt.problem };
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map((option) => stripChoiceLabel(oneLine(option)))
    .filter(Boolean);
  if (options.length !== 4) return { ok: false, problem: 'Each exercise needs exactly 4 options.' };
  const keys = new Set(options.map((option) => option.toLowerCase()));
  if (keys.size !== 4) return { ok: false, problem: 'The 4 options must be different.' };
  const answer = stripChoiceLabel(oneLine(raw.correctAnswer));
  const correctAnswer = options.find((option) => option.toLowerCase() === answer.toLowerCase());
  if (!correctAnswer) return { ok: false, problem: 'The correct answer must be one of the 4 options.' };
  const explanation = oneLine(raw.explanation);
  if (!explanation) return { ok: false, problem: 'Each exercise needs a one-line explanation.' };
  const item: GrammarChoice = {
    kind: 'choice',
    prompt: prompt.prompt,
    options,
    correctAnswer,
    explanation: explanation.slice(0, 220),
  };
  const quality = choiceQualityProblem(item, exercise);
  if (quality) {
    const repaired = repairGrammarChoice(item, exercise);
    if (!repaired || choiceQualityProblem(repaired, exercise)) return { ok: false, problem: quality };
    return { ok: true, item: repaired };
  }
  return { ok: true, item };
}

const FORMAT_NAMES = new Set<GrammarFormat>(['gap', 'correct', 'error', 'transform', 'order', 'match']);

function readFormat(raw: Record<string, unknown>): GrammarFormat {
  const named = oneLine(raw.format).toLowerCase();
  if (FORMAT_NAMES.has(named as GrammarFormat)) return named as GrammarFormat;
  if (Array.isArray(raw.left) && Array.isArray(raw.right)) return 'match';
  if (oneLine(raw.keyword)) return 'transform';
  if (Array.isArray(raw.chunks) && raw.chunks.length >= 4 && !Array.isArray(raw.options)) return 'order';
  return 'gap';
}

function sentenceWords(value: string): string[] {
  return value.replace(/[^\p{L}\p{N}'’ -]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
}

function sourceSentence(prompt: string): string {
  const marked = prompt.match(/fix the mistake:\s*(.+)$/i);
  if (marked?.[1]) return oneLine(marked[1]);
  const quoted = prompt.match(/[“"]([^”"]+)[”"]/);
  if (quoted?.[1]) return oneLine(quoted[1]);
  if (/[.!?]$/.test(prompt) && sentenceWords(prompt).length >= 4) return prompt;
  return '';
}

function fourSentences(raw: Record<string, unknown>): { options: string[]; correctAnswer: string } | { problem: string } {
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map((option) => stripChoiceLabel(oneLine(option)))
    .filter(Boolean);
  if (options.length !== 4) return { problem: 'Each exercise needs exactly 4 options.' };
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) return { problem: 'The 4 options must be different.' };
  if (options.some((option) => !/[.!?]$/.test(option) || sentenceWords(option).length < 4)) {
    return { problem: 'Each option must be one full sentence.' };
  }
  const answer = stripChoiceLabel(oneLine(raw.correctAnswer));
  const correctAnswer = options.find((option) => option.toLowerCase() === answer.toLowerCase());
  if (!correctAnswer) return { problem: 'The correct answer must be one of the 4 options.' };
  return { options, correctAnswer };
}

function validateSentenceChoice(raw: Record<string, unknown>, format: 'correct' | 'error'): { ok: true; item: GrammarChoice } | { ok: false; problem: string } {
  const built = fourSentences(raw);
  if ('problem' in built) return { ok: false, problem: built.problem };
  const explanation = oneLine(raw.explanation);
  if (!explanation) return { ok: false, problem: 'Each exercise needs a one-line explanation.' };
  let prompt = oneLine(raw.prompt);
  if (format === 'correct') {
    if (!/correct/i.test(prompt)) prompt = 'Which sentence is correct?';
  } else {
    const source = sourceSentence(prompt);
    if (!source) return { ok: false, problem: 'Name the sentence that has the mistake.' };
    if (normalizeTypedAnswer(source) === normalizeTypedAnswer(built.correctAnswer)) {
      return { ok: false, problem: 'The correction must change the sentence.' };
    }
    if (!/^fix the mistake:/i.test(prompt)) prompt = `Fix the mistake: ${source}`;
  }
  return {
    ok: true,
    item: {
      kind: 'choice',
      format,
      prompt,
      options: built.options,
      correctAnswer: built.correctAnswer,
      explanation: explanation.slice(0, 220),
    },
  };
}

function validateRewrite(raw: Record<string, unknown>): { ok: true; item: GrammarRewrite } | { ok: false; problem: string } {
  const keyword = oneLine(raw.keyword).replace(/[^A-Za-z' -]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!keyword || keyword.split(' ').length > 3) return { ok: false, problem: 'A rewrite needs one key word, or a short phrase of up to three words.' };
  const correctAnswer = oneLine(raw.correctAnswer);
  if (!/[.!?]$/.test(correctAnswer) || sentenceWords(correctAnswer).length < 4 || sentenceWords(correctAnswer).length > 40) {
    return { ok: false, problem: 'The rewritten sentence must be one full sentence.' };
  }
  const word = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!new RegExp(`\\b${word}\\b`, 'i').test(correctAnswer)) return { ok: false, problem: 'The rewritten sentence must use the given word.' };
  const explanation = oneLine(raw.explanation);
  if (!explanation) return { ok: false, problem: 'Each exercise needs a one-line explanation.' };
  let prompt = oneLine(raw.prompt);
  const source = sourceSentence(prompt);
  if (source && normalizeTypedAnswer(source) === normalizeTypedAnswer(correctAnswer)) {
    return { ok: false, problem: 'The rewrite must change the sentence.' };
  }
  if (!prompt) prompt = `Rewrite the sentence using ${keyword.toUpperCase()}.`;
  return {
    ok: true,
    item: {
      kind: 'rewrite',
      format: 'transform',
      prompt,
      keyword: keyword.toUpperCase(),
      correctAnswer,
      explanation: explanation.slice(0, 220),
    },
  };
}

function validateMatch(raw: Record<string, unknown>): { ok: true; item: GrammarMatch } | { ok: false; problem: string } {
  const clean = (value: unknown) => (Array.isArray(value) ? value : []).map((part) => oneLine(part)).filter(Boolean);
  const left = clean(raw.left);
  const right = clean(raw.right);
  if (left.length !== 4 || right.length !== 4) return { ok: false, problem: 'A matching item needs 4 starts and 4 endings.' };
  const halves = [...left, ...right];
  if (new Set(halves.map((part) => part.toLowerCase())).size !== 8) return { ok: false, problem: 'The halves must all be different.' };
  if (halves.some((part) => sentenceWords(part).length < 2)) return { ok: false, problem: 'Each half needs at least two words.' };
  if (left.some((part, index) => !/[.!?]$/.test(`${part} ${right[index]}`.replace(/\s+/g, ' ').trim()))) {
    return { ok: false, problem: 'Each matched pair must be one sentence.' };
  }
  const explanation = oneLine(raw.explanation);
  if (!explanation) return { ok: false, problem: 'Each exercise needs a one-line explanation.' };
  const prompt = oneLine(raw.prompt) || 'Match the halves.';
  return { ok: true, item: { kind: 'match', format: 'match', prompt, left, right, explanation: explanation.slice(0, 220) } };
}

function validateItem(raw: Record<string, unknown>, request: GrammarRequest): { ok: true; item: GrammarItem } | { ok: false; problem: string } {
  const format = readFormat(raw);
  if (format === 'order') return validateOrder(raw, request.level);
  if (format === 'match') return validateMatch(raw);
  if (format === 'transform') return validateRewrite(raw);
  if (format === 'correct' || format === 'error') return validateSentenceChoice(raw, format);
  return validateChoice(raw, request.exercise);
}

function validateOrder(raw: Record<string, unknown>, level: GrammarLevel): { ok: true; item: GrammarOrder } | { ok: false; problem: string } {
  const chunks = (Array.isArray(raw.chunks) ? raw.chunks : [])
    .map((chunk) => oneLine(chunk))
    .filter(Boolean);
  if (chunks.length < 4 || chunks.length > 6) return { ok: false, problem: 'Put-in-order items need 4 to 6 parts.' };
  const keys = new Set(chunks.map((chunk) => chunk.toLowerCase()));
  if (keys.size !== chunks.length) return { ok: false, problem: 'The parts of an order item must be different.' };
  const explanation = oneLine(raw.explanation);
  if (!explanation) return { ok: false, problem: 'Each exercise needs a one-line explanation.' };
  const prompt = oneLine(raw.prompt) || 'Put these parts in order.';
  const item: GrammarOrder = {
    kind: 'order',
    prompt,
    chunks,
    explanation: explanation.slice(0, 220),
  };
  const quality = orderQualityProblem(item, level);
  if (quality) return { ok: false, problem: quality };
  return { ok: true, item };
}

type ScoredItem = { item: GrammarItem; index: number };

function answerKey(item: GrammarItem): string {
  if (item.kind === 'choice') return item.correctAnswer.toLowerCase();
  if (item.kind === 'order') return item.chunks.join('|').toLowerCase();
  if (item.kind === 'rewrite') return normalizeTypedAnswer(item.correctAnswer);
  return item.left.map((part, index) => `${part}|${item.right[index] ?? ''}`).join('||').toLowerCase();
}

function promptKey(item: GrammarItem): string {
  if (item.kind === 'match') return item.left.join('|').toLowerCase();
  return item.prompt.toLowerCase();
}

function grammarSetFrom(request: GrammarRequest, items: GrammarItem[]): GrammarSet {
  return {
    level: request.level,
    exercise: request.exercise,
    topic: request.topic.trim(),
    title: grammarTitle(request.exercise),
    items,
  };
}

/** Keep the strongest passing items, at most GRAMMAR_ITEM_COUNT, without repeating an answer or a base verb. */
function selectGrammarItems(pool: ScoredItem[], request: GrammarRequest, problems: string[]): GrammarItem[] {
  const ranked = [...pool].sort((left, right) => itemScore(right.item, request) - itemScore(left.item, request) || left.index - right.index);
  const seenAnswers = new Set<string>();
  const seenPrompts = new Set<string>();
  const verbCounts = new Map<string, number>();
  const items: GrammarItem[] = [];
  const take = (entry: ScoredItem): boolean => {
    const key = answerKey(entry.item);
    if (seenAnswers.has(key)) {
      problems.push('Do not repeat the same correct answer. Test a different point.');
      return false;
    }
    if ((entry.item.kind === 'choice' || entry.item.kind === 'rewrite') && seenPrompts.has(promptKey(entry.item))) {
      problems.push('Do not repeat the same sentence.');
      return false;
    }
    if (request.exercise === 'phrasal' && entry.item.kind === 'choice' && grammarItemFormat(entry.item) === 'gap') {
      const verb = mainPhrasalVerb(entry.item.options);
      if ((verbCounts.get(verb) ?? 0) >= 2) {
        problems.push('Use each base verb in at most two items.');
        return false;
      }
      verbCounts.set(verb, (verbCounts.get(verb) ?? 0) + 1);
    }
    seenAnswers.add(key);
    if (entry.item.kind === 'choice' || entry.item.kind === 'rewrite') seenPrompts.add(promptKey(entry.item));
    items.push(entry.item);
    return true;
  };
  const formats = [...new Set(ranked.map((entry) => grammarItemFormat(entry.item)))];
  if (formats.length > 1) {
    const buckets = new Map<GrammarFormat, ScoredItem[]>(formats.map((format) => [format, []]));
    for (const entry of ranked) buckets.get(grammarItemFormat(entry.item))?.push(entry);
    let moved = true;
    while (items.length < GRAMMAR_ITEM_COUNT && moved) {
      moved = false;
      for (const format of formats) {
        if (items.length >= GRAMMAR_ITEM_COUNT) break;
        const bucket = buckets.get(format) ?? [];
        while (bucket.length) {
          const entry = bucket.shift();
          if (entry && take(entry)) {
            moved = true;
            break;
          }
        }
      }
    }
  }
  if (items.length < GRAMMAR_ITEM_COUNT) {
    for (const entry of ranked) {
      if (items.includes(entry.item)) continue;
      if (take(entry) && items.length === GRAMMAR_ITEM_COUNT) break;
    }
  }
  return items;
}

export type GrammarNormalizeResult =
  | { ok: true; set: GrammarSet; items: GrammarItem[] }
  | { ok: false; problems: string[]; items: GrammarItem[] };

function finishGrammarSet(
  request: GrammarRequest,
  items: GrammarItem[],
  problems: string[],
  random: () => number,
): GrammarNormalizeResult {
  const ready = items.map((item) => (item.kind === 'choice' ? shuffleChoiceOptions(item, random) : item));
  if (ready.length < GRAMMAR_MIN_ITEMS) {
    const summary = `Only ${ready.length} exercises were usable. Need at least ${GRAMMAR_MIN_ITEMS}.`;
    return { ok: false, problems: [summary, ...problems].slice(0, 8), items: ready };
  }
  const set = grammarSetFrom(request, ready);
  return { ok: true, set, items: set.items };
}

/**
 * Turn a Gemini grammar payload into a playable set.
 * Keeps the best GRAMMAR_ITEM_COUNT items when more pass, and still returns a set at GRAMMAR_MIN_ITEMS.
 * Multiple-choice options are shuffled so the correct answer is not always the first one.
 * Pass kept items to merge a top-up payload without repeating them.
 */
export function normalizeGrammarSet(
  raw: unknown,
  request: GrammarRequest,
  options?: { kept?: GrammarItem[]; random?: () => number },
): GrammarNormalizeResult {
  const kept = options?.kept ?? [];
  const random = options?.random ?? Math.random;
  const pool: ScoredItem[] = kept.map((item, index) => ({ item, index }));
  const problems: string[] = [];
  const rows = readRawItems(raw);
  if (!rows) {
    const items = selectGrammarItems(pool, request, problems);
    if (!kept.length) return { ok: false, problems: ['Return a JSON object with an items array.'], items: [] };
    return finishGrammarSet(request, items, problems, random);
  }
  rows.forEach((row, index) => {
    if (!row || typeof row !== 'object') {
      problems.push('Each item must be an object.');
      return;
    }
    const record = row as Record<string, unknown>;
    const checked = validateItem(record, request);
    if (!checked.ok) {
      problems.push(checked.problem);
      return;
    }
    pool.push({ item: checked.item, index: kept.length + index + 1 });
  });
  return finishGrammarSet(request, selectGrammarItems(pool, request, problems), problems, random);
}

export function buildGrammarPrompt(
  request: GrammarRequest,
  correction?: string,
  options?: { count?: number; extra?: string; seed?: number },
): string {
  const count = options?.count ?? GRAMMAR_GENERATION_COUNT;
  const seed = options?.seed ?? Math.floor(Math.random() * 10000);
  const itemWord = count === 1 ? 'item' : 'items';
  const topic = request.topic.trim().replace(/["\n\r]/g, ' ');
  const topicLine = topic
    ? `Topic: "${topic}". Cover different aspects of this topic across the ${count} ${itemWord}. Vary the items. For example, present perfect should mix has/have, past participles, already/yet/just, for/since, and present perfect versus past simple. Do not test the same contrast every time.`
    : 'Choose useful grammar for this level. Vary the items. Each item should test a different point.';
  return `
You write English grammar exercises for learners around the world. Explanations use clear, simple English.
Level: ${request.level}.
Exercise: ${exerciseLabel(request.exercise)}.
Make exactly ${count} ${itemWord}. A finished set has ${count} exercises, not fewer.
${levelGuide(request.level, request.exercise)}
${topicLine}
${taskGuide(request.exercise, request.level)}
${c1BlankScenario(request, seed)}
${variationNote(request, seed)}
${options?.extra ?? ''}
Self-check every item before you keep it:
- Put the correct answer into the gap and read the whole sentence. It must be natural, idiomatic, and fully correct.
- Inflect every option to the tense and person the gap needs. A past sentence uses the past ("fell out", not "fall out"). A gap after had, have, or has uses the participle ("had fallen out"). He, she, or it in the present uses the -s form ("falls out").
- Do not put a particle in the option when a preposition is already written after the gap. Bad: "They eventually _____ over a disagreement" with "fall out with", because that reads "fall out with over". Good: "fell out".
- Do not repeat a word. Bad: "only after the meeting _____ that I realized" with the answer "that", because that makes "that that".
- Do not mix tenses. Bad: "What _____ was a better sense" with the answer "is needed".
- Then try each wrong option in the same gap. Exactly one option may be correct. If a second option also sounds acceptable, change the sentence or the options.
- Do not offer two answers that both fit. Never offer both "is going to" and "will" when either sounds natural. Never offer both "is" and "was" after "The reason ... _____ because". Never offer both "could" and "might" when either is acceptable. Also avoid "has been postponed" and "had been postponed" when the sentence does not force one of them.
- In a relative clause, never offer both "that" and "who" for the same gap, and never offer both "which" and "that".
- Before finalizing each item, test every distractor in the gap; if any distractor is grammatical and natural in any common variety of English, replace it.
- After suggest, recommend, or insist, do not offer both a gerund and a that-clause or "we + verb". Bad: "She suggested _____ to the restaurant" with "going" and "we go", because both are correct.
- Do not offer more than one of "might have", "could have", "should have", and "ought to have" when the sentence allows both reproach and possibility. Bad: "You _____ told me you were struggling; I would have helped."
- In a cleft that starts with "It was" or "It is", do not offer more than one of "that", "which", and "who".
- Do not test present perfect against past simple with already, just, or yet when American English also accepts the past simple. Avoid that contrast, or make the wrong option clearly ungrammatical.
- Do not use the same correct answer twice in the set.
- A gap item writes the gap as exactly ${GAP}. One gap only. The other formats have no gap.
- explanation is ONE short sentence. No line breaks.
- Do not prefix options or parts with A, B, C, or D.
${request.exercise === 'order' ? '' : '- Put the correct option in a different position from item to item. Do not leave it first every time.\n'}${formatGuide(request, seed, count)}
${shapeGuide(request.exercise)}
${correction ? `Fix these problems:\n${correction}` : ''}
Return only JSON.
`.trim();
}

const B1_FEATURED = [...BASIC_PHRASALS];
const B2_FEATURED = [...B2_PHRASALS];
const FEATURED_SAMPLE_MIN = 8;
const FEATURED_SAMPLE_SPAN = 5;
const C1_GROUP_MIN = 5;
const C1_GROUP_SPAN = 3;
const BLANKS_SAMPLE_MIN = 6;
const BLANKS_SAMPLE_SPAN = 5;

function randomFromSeed(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** `min` to `min + span - 1` entries, chosen from the pool by the variation seed. */
function featuredSample(pool: readonly string[], seed: number, min: number, span: number): string[] {
  const stable = seed >>> 0;
  const count = Math.min(pool.length, min + (stable % span));
  return shuffleList(pool, randomFromSeed(stable)).slice(0, count);
}

/** 8 to 12 verbs, chosen from the level pool by the variation seed. */
function featuredPhrasals(pool: readonly string[], seed: number): string[] {
  return featuredSample(pool, seed, FEATURED_SAMPLE_MIN, FEATURED_SAMPLE_SPAN);
}

function c1VerbGroups(): { verb: string; phrases: string[] }[] {
  const byVerb = new Map<string, string[]>();
  for (const phrase of C1_PHRASALS) {
    const verb = phrase.split(' ')[0] ?? '';
    const phrases = byVerb.get(verb) ?? [];
    phrases.push(phrase);
    byVerb.set(verb, phrases);
  }
  return [...byVerb.entries()]
    .map(([verb, phrases]) => ({ verb, phrases: [...phrases].sort() }))
    .filter((entry) => entry.phrases.length >= 3)
    .sort((left, right) => left.verb.localeCompare(right.verb));
}

/**
 * 5 to 7 groups. Each group is three or four real particles of one verb,
 * so the model can copy them as the options instead of inventing a particle.
 */
function featuredC1Line(seed: number): string {
  const groups = c1VerbGroups();
  const stable = seed >>> 0;
  const count = Math.min(groups.length, C1_GROUP_MIN + (stable % C1_GROUP_SPAN));
  return shuffleList(groups, randomFromSeed(stable)).slice(0, count).map((group) => {
    const start = stable % group.phrases.length;
    const rotated = group.phrases.slice(start).concat(group.phrases.slice(0, start));
    return rotated.slice(0, 4).join(', ');
  }).join('; ');
}

/** 6 to 10 structures, chosen from the level pool by the variation seed. */
function featuredBlankTargets(pool: readonly string[], seed: number): string[] {
  return featuredSample(pool, seed, BLANKS_SAMPLE_MIN, BLANKS_SAMPLE_SPAN);
}

// Single-gap structures for fill-in-the-blank MCQs. Each name is one teachable target.
// Names stay free of commas and full stops so the prompt line can list them.
export const B1_BLANK_TARGETS = [
  'past simple with a finished time marker',
  'past continuous for an action in progress',
  'past simple versus past continuous',
  'present simple for habits',
  'present continuous for something happening now',
  'present continuous for a fixed arrangement',
  'present perfect for life experience',
  'present perfect with for',
  'present perfect with since',
  'present perfect versus past simple with a finished time',
  'going to for a plan already made',
  'will for a decision made while speaking',
  'zero conditional for general facts',
  'first conditional with if plus present simple',
  'used to for a past habit that stopped',
  'comparative adjectives with than',
  'superlative adjectives with the',
  'as plus adjective plus as',
  'too plus adjective',
  'adjective plus enough',
  'much versus many',
  'a few versus a little',
  'some versus any',
  'a or an before a singular countable noun',
  'the when the noun is already known',
  'no article for general plural nouns',
  'defining relative clause with who',
  'defining relative clause with which',
  'defining relative clause with where',
  'must for a personal obligation',
  'have to for an external rule',
  'should for advice',
  'can for present ability',
  'could for past ability',
  'preposition of time in',
  'preposition of time on',
  'preposition of time at',
  'preposition of place in on or at',
  'verb followed by a to-infinitive',
  'verb followed by a gerund',
  'so versus such',
  'there is versus there are',
  'something anything or nothing',
  'possessive apostrophe s',
  'whose in a question',
  'adverb of frequency before the main verb',
  'reflexive pronouns',
  'might for present possibility',
  'present simple passive',
  'past simple passive',
];

export const B2_BLANK_TARGETS = [
  'second conditional for an unreal present',
  'third conditional for an unreal past',
  'present perfect passive',
  'passive with a by phrase',
  'reported statements with backshift',
  'reported questions with if or whether',
  'reported commands with tell plus to-infinitive',
  'non-defining relative clause',
  'wish plus past simple for a present wish',
  'wish plus would for another person habit',
  'be used to plus gerund',
  'get used to plus gerund',
  'must for a present deduction',
  'cannot for a negative present deduction',
  'should have for past criticism',
  'past perfect for the earlier past event',
  'past perfect continuous',
  'present perfect continuous for duration until now',
  'future continuous',
  'future perfect with by',
  'causative have something done',
  'so that for purpose',
  'in order to for purpose',
  'although or even though',
  'despite plus a noun or gerund',
  'unless in a real conditional',
  'as long as',
  'in case for a precaution',
  'provided that',
  'neither nor',
  'so do I or neither do I',
  'question tag',
  'relative pronoun whose',
  'preposition plus a relative pronoun',
  'remember doing versus remember to do',
  'stop doing versus stop to do',
  'would rather plus the base verb',
  'had better',
  'it is time plus past simple',
  'indirect question word order',
  'must not versus do not have to',
  'make someone do something',
  'let someone do something',
  'the more the more',
  'so plus adjective plus that',
  'such a plus noun plus that',
  'was going to for a future in the past',
  'be supposed to',
  'was able to for a specific past success',
  'by the time plus past perfect',
  'whatever or whoever',
  'it is said that for a report',
  'a great deal of or plenty of',
  'prefer plus gerund or to-infinitive',
  'would rather someone did',
  'future in time clauses with the present simple',
];

export const C1_BLANK_TARGETS = [
  'cleft with it was and that',
  'cleft with what',
  'cleft with it was not until',
  'mixed conditional past cause and present result',
  'mixed conditional present cause and past result',
  'mandative subjunctive after it is essential that',
  'mandative subjunctive after demand that',
  'present participle clause giving a reason',
  'perfect participle with having plus past participle',
  'must have for a past deduction',
  'cannot have for a negative past deduction',
  'need not have for an unnecessary past action',
  'should have for past criticism with one modal only',
  'might have for past possibility with one modal only',
  'linker nevertheless',
  'linker whereas',
  'linker thereby plus participle',
  'wish plus past perfect',
  'if only plus past perfect',
  'would rather plus past about another person',
  'it is high time plus past simple',
  'as if plus past for an unreal comparison',
  'reduced relative clause',
  'which referring to the whole clause',
  'preposition before the relative pronoun',
  'reporting passive is believed to',
  'perfect infinitive is thought to have',
  'passive infinitive such as needs to be done',
  'but for plus a noun',
  'if it were not for',
  'given that',
  'with a view to plus gerund',
  'for fear of plus gerund',
  'in the event of',
  'on behalf of',
  'in light of',
  'with regard to',
  'as opposed to',
  'in terms of',
  'irrespective of',
  'result in versus result from',
  'adjective plus preposition aware of',
  'adjective plus preposition keen on',
  'noun plus preposition an increase in',
  'emphatic do does or did',
  'substitution with do so',
  'ellipsis so or not after hope or think',
  'collocation make a decision or do research',
  'hedging with appears to have',
  'future perfect continuous',
  'no matter how',
  'on condition that',
  'owing to',
  'accuse someone of plus gerund',
  'deny plus gerund',
  'object to plus gerund',
  'be bound to',
  'be on the point of plus gerund',
  'by means of',
  'in accordance with',
];

function blankPool(level: GrammarLevel): readonly string[] {
  if (level === 'C1') return C1_BLANK_TARGETS;
  if (level === 'B2') return B2_BLANK_TARGETS;
  return B1_BLANK_TARGETS;
}

function variationNote(request: GrammarRequest, seed: number): string {
  if (request.exercise === 'phrasal') {
    if (request.level === 'C1') {
      return `Variation seed ${seed}. Each item uses the phrases of one group below as its options. The correct answer must be one phrase from that group. A group of three needs a fourth option copied from a different group. Do not invent a particle. Include several of these in this set: ${featuredC1Line(seed)}. Do not repeat items from an earlier set.`;
    }
    const pool = request.level === 'B2' ? B2_FEATURED : B1_FEATURED;
    const featured = featuredPhrasals(pool, seed);
    return `Variation seed ${seed}. Use a fresh mix of phrasal verbs. Include several of these in this set: ${featured.join(', ')}. Do not repeat items from an earlier set.`;
  }
  if (request.exercise === 'blanks') {
    const featured = featuredBlankTargets(blankPool(request.level), seed);
    const line = `Include several of these structures or contrasts in this set: ${featured.join(', ')}. Do not repeat structures from an earlier set.`;
    if (request.level === 'C1') return line;
    return `Variation seed ${seed}. ${line}`;
  }
  return `Variation seed ${seed}. Vary the sentences so this set does not repeat an earlier one.`;
}

function usedSentences(items: GrammarItem[]): string[] {
  return items.map((item) => {
    if (item.kind === 'choice' || item.kind === 'rewrite') return item.prompt;
    if (item.kind === 'order') return item.chunks.join(' ');
    return item.left.map((part, index) => `${part} ${item.right[index] ?? ''}`).join(' | ');
  }).slice(0, 8);
}

function exclusionNote(request: GrammarRequest, kept: GrammarItem[]): string {
  if (!kept.length) return '';
  const lines = [
    'These items are new. Do not repeat a sentence or a correct answer already used.',
    `Do not reuse these sentences: ${usedSentences(kept).join(' | ')}`,
  ];
  if (request.exercise === 'phrasal') {
    const verbs = [...new Set(kept.flatMap((item) => (item.kind === 'choice' ? [mainPhrasalVerb(item.options)] : [])))].filter(Boolean);
    if (verbs.length) lines.push(`Do not use these base verbs again: ${verbs.join(', ')}.`);
  } else {
    const answers = kept.flatMap((item) => (
      item.kind === 'choice' || item.kind === 'rewrite' ? [item.correctAnswer] : []
    ));
    if (answers.length) lines.push(`Do not use these correct answers again: ${answers.join(', ')}.`);
  }
  return lines.join('\n');
}

/** Ask only for the items still needed, leaving out verbs and sentences already kept. */
export function buildGrammarTopUpPrompt(
  request: GrammarRequest,
  needed: number,
  kept: GrammarItem[],
  correction?: string,
): string {
  return buildGrammarPrompt(request, correction, { count: needed, extra: exclusionNote(request, kept) });
}

function levelGuide(level: GrammarLevel, exercise: GrammarExerciseType): string {
  if (exercise === 'phrasal') {
    if (level === 'C1') return 'Use advanced but standard phrasal verbs. Each item must use at least three real particles of one verb, copied from one group named for this set. Do not invent a particle, and do not build four options for a verb that has only one, such as gloss over. Do not use basic B1 phrasal verbs at C1. "Put off a meeting", get up, look for, turn off, give up, and look after are too easy.';
    if (level === 'B2') return 'Use upper-intermediate phrasal verbs, the kind a B2 learner meets in work, study, and the news. Do not fill the set with basic B1 items such as get up, look for, and turn off.';
    return 'Use common everyday B1 phrasal verbs such as get up, look for, turn off, give up, and look after.';
  }
  if (exercise === 'order') {
    if (level === 'C1') return 'Write one everyday sentence of 20 to 28 words, in 5 or 6 parts. Vary the items: a time clause, a reason, a relative clause, a result, or a condition. Use inversion such as Not only in at most one item in the set. Exactly one order must be possible. A pronoun that points back must come after the noun. Avoid awkward constructions.';
    if (level === 'B2') return 'Use B2 grammar in the paragraphs: conditionals, the passive, reported speech, or relative clauses. One logical order only. Vary the situation and the connectors.';
    return 'Write a short everyday paragraph in clear intermediate English. One logical order only. Vary the situation and the connectors.';
  }
  if (level === 'C1') return 'Vary the structure of every item in this set, and do not repeat the same patterns you used in earlier sets. Do not keep using Not only, What ... needs is, Had ... known, Little did, Never before, or Should you require. Draw on advanced grammar such as cleft sentences, mixed conditionals, the subjunctive, participle clauses, modal perfects, advanced linkers, and collocations, and use several of the structures named for this set. Prefer natural, idiomatic sentences. Avoid awkward constructions built only to show a rule.';
  if (level === 'B2') return 'Test a wide spread of upper-intermediate grammar, not the same few areas every time. Use several of the structures or contrasts named for this set. Add a time word or a reporting detail so only one option fits.';
  return 'Test a wide spread of B1 grammar, not the same few tenses every time. Use several of the structures or contrasts named for this set. Add a time word when the tense is what you are testing.';
}

const C1_SCENES = [
  'a delayed train and a missed meeting',
  'a scientist checking a surprising result',
  'neighbours sorting out a shared garden',
  'a journalist editing a difficult article',
  'two colleagues planning a product launch',
  'a nurse finishing a long night shift',
  'an architect reviewing a building plan',
  'friends organising a weekend away',
];

function c1BlankScenario(request: GrammarRequest, seed: number): string {
  if (request.level !== 'C1' || request.exercise !== 'blanks') return '';
  const scene = C1_SCENES[Math.floor(Math.random() * C1_SCENES.length)];
  return `Variation seed ${seed}. Write new sentences about this situation: ${scene}. Do not reuse textbook lines from earlier sets, such as "Hardly had I entered".`;
}

function taskGuide(exercise: GrammarExerciseType, level: GrammarLevel): string {
  if (exercise === 'order') {
    if (level === 'C1') {
      return 'Each item is one everyday sentence of 20 to 28 words, and never more than 40, split into 5 or 6 chunks, already in the correct order. Vary the length and the shape: one item can open with a time or reason, another with a relative clause, another with so that or a condition. Do not start more than one item with Not only, Hardly, Little, or Never. Each chunk has at least 3 words. Only the last chunk ends with . ! or ?. A which or who chunk comes immediately after the only earlier chunk that ends with a comma and a noun. Do not use two chunks that could swap. Do not let a which-clause fit after a second noun. chunks are the correct order. The app shuffles them before the learner sees them.';
    }
    if (level === 'B1') {
      return 'Each item is a different short paragraph of 4 to 6 full sentences. Each piece must start with a capital letter, end with . ! or ?, and still make sense on its own. Joined in order, the steps must read naturally. Do not use a fragment such as "until the crust was golden brown" as its own piece. Do not repeat the same scene, such as a morning routine, cooking, or the airport. Vary the connectors. Do not always use First, Then, After that, and Finally. Use because, once, when, after, before, meanwhile, as soon as, or later. Use "so" only for a result, not for a simple next step.';
    }
    return 'Each item is a different short paragraph of 4 to 6 sentences or clauses. Do not repeat the same scene, such as a morning routine, cooking, or the airport. Vary the connectors. Do not always use First, Then, After that, and Finally. Use because, once, when, after, before, meanwhile, as soon as, or later. Use "so" only for a result, not for a simple next step. Do not split one sentence into adverbials that could go in more than one place. The last part ends with . ! or ?';
  }
  if (exercise === 'phrasal') {
    return 'Each prompt is one natural sentence with exactly one gap written as _____. Every option must be a real phrasal verb, inflected so it fits that gap. Never put a separable phrasal verb such as call back, put on, or turn off immediately before me, you, him, her, it, us, or them. "I will call back you" is wrong. Write "I will call you _____ " with the answer "back", or use a noun object such as "I will _____ the client". If the sentence is past, write "fell out", not "fall out". If the gap follows had, have, or has, write "fallen out". If the words after the gap already include a preposition, do not put another particle in the option. Bad: "They eventually _____ over a disagreement" with "fall out with". Good: options "fell in", "fell back", "fell over", and "fell out". Do not invent particles. Bad: "gloss up", "dream off". Good: "gloss over", "dream up". Use either at least three options with the same verb and different real particles, or two options with the same verb plus two other real phrasal verbs. Four real particles of the same verb is best, such as put off, put up, put out, and put on. Use each base verb in at most two items. Exactly one option may be the natural answer. Do not offer two particles that both fit, such as "call in" and "call up" for reservists, "gave up" and "gave in", or "make off with" and "make away with". Never use a single-word verb such as "shelve". Never use near-synonyms such as make out and catch on to, go over and iron out, or speak to and tell off.';
  }
  return 'Each prompt is one natural sentence with exactly one gap written as _____. Never put a separable phrasal verb such as call back or turn off immediately before me, you, him, her, it, us, or them. The 4 options are single words or short phrases. Wrong options must be clearly wrong in this sentence, in British and American English. Do not pair "will" with "is going to" or "are going to". Do not make an item from degree adverbs such as somewhat, slightly, rather, fairly, quite, pretty, or a bit. Do not pair "going to" with "will", or two tenses that both fit. Do not offer two phrasal verbs that both fit, such as gave up and gave in, or make off with and make away with. After suggest, recommend, or insist, do not offer both a gerund and a that-clause. Do not offer two modal perfects such as "might have" and "should have" unless the sentence forces one. A cleft starting "It was" or "It is" must not offer two of "that", "which", and "who".';
}

function formatGuide(request: GrammarRequest, seed: number, count: number): string {
  const plan = grammarFormatPlan(request.exercise, seed, count);
  const used = [...new Set(plan)];
  const lines = [
    'Mix the formats. Keep every sentence under 16 words. Write the items in this order:',
    plan.map((format, index) => `${index + 1}. ${format}`).join('\n'),
    'Each item includes "format" with that name.',
  ];
  if (used.includes('gap')) lines.push('gap: one natural sentence, exactly one _____, and 4 short options. correctAnswer is the only option that fits.');
  if (used.includes('correct')) lines.push('correct: prompt "Which sentence is correct?" and 4 full sentences about one point. Exactly one sentence is grammatical. correctAnswer copies that sentence. No gap and no keyword.');
  if (used.includes('error')) lines.push('error: prompt starts with "Fix the mistake:" and one sentence that has exactly one grammar mistake. 4 full-sentence options. correctAnswer is that sentence with the one mistake fixed. It must not be the same sentence. No gap.');
  if (used.includes('transform')) lines.push('transform: prompt gives the original sentence. keyword is one word, or two or three words, written in capitals. correctAnswer is the only acceptable rewrite and it contains keyword. Do not add options.');
  if (used.includes('order')) lines.push('order: chunks are the parts already in the only correct order. No options.');
  if (used.includes('match')) lines.push('match: prompt "Match the halves." left is 4 sentence starts and right is 4 endings in the same order, so left 1 matches right 1. Each pair is one grammatical sentence, and no other pairing is grammatical.');
  return lines.join('\n');
}

function shapeGuide(exercise: GrammarExerciseType): string {
  if (exercise === 'order') {
    return 'JSON shape: {"items":[{"format":"order","prompt":"Put these parts in order.","chunks":["First part.","Second part.","Third part.","Last part."],"explanation":"One short sentence."},{"format":"match","prompt":"Match the halves.","left":["She arrived early","They left quietly","I can swim well","We were tired"],"right":["before noon.","after lunch.","but he cannot.","so we sat down."],"explanation":"Each start has one ending."}]}';
  }
  return 'JSON shape: {"items":[{"format":"gap","prompt":"She _____ home yesterday.","options":["goes","went","go","going"],"correctAnswer":"went","explanation":"Yesterday needs the past simple."},{"format":"transform","prompt":"Rewrite the sentence. She finished.","keyword":"ALREADY","correctAnswer":"She has already finished.","explanation":"Already sits with the present perfect."}]}';
}

/** Fisher-Yates. `random` returns a number in [0, 1). */
function shuffleList<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.min(index, Math.floor(random() * (index + 1)));
    const current = copy[index];
    copy[index] = copy[swap];
    copy[swap] = current;
  }
  return copy;
}

/**
 * Spread the correct option across the choices.
 * correctAnswer stays the option text, so its letter is its index after the shuffle.
 */
export function shuffleChoiceOptions(item: GrammarChoice, random: () => number = Math.random): GrammarChoice {
  const options = shuffleList(item.options, random);
  const correctAnswer = options.find((option) => option.toLowerCase() === item.correctAnswer.toLowerCase()) ?? item.correctAnswer;
  return { ...item, options, correctAnswer };
}

function hashRandom(seed: string): () => number {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  }
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function sameSequence<T>(left: readonly T[], right: readonly T[]): boolean {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

/**
 * A stable Fisher-Yates. If the result is still the answer order, move the first part
 * so the learner never sees the chunks already solved.
 */
/** Stable option order. The correct text stays the same; only its letter changes. */
export function presentOptions(options: readonly string[], seed: string): string[] {
  if (options.length < 2) return [...options];
  return shuffleList(options, hashRandom(`${seed}|options`));
}

/** Shuffled parts. Each id is the original position, so repeated words stay distinct. */
export function presentOrderChunks(chunks: readonly string[], seed: string): GrammarChunk[] {
  const tagged = chunks.map((text, index) => ({ id: `c${index}`, text }));
  if (tagged.length < 2) return tagged;
  let next = shuffleList(tagged, hashRandom(seed));
  const texts = () => next.map((item) => item.text);
  if (sameSequence(texts(), chunks)) next = [...next.slice(1), next[0]];
  if (sameSequence(texts(), chunks)) {
    const swapped = [...next];
    const held = swapped[0];
    swapped[0] = swapped[swapped.length - 1];
    swapped[swapped.length - 1] = held;
    next = swapped;
  }
  return next;
}

export function presentChunks(chunks: readonly string[], seed: string): string[] {
  return presentOrderChunks(chunks, seed).map((item) => item.text);
}

/** Shuffle parts so the learner does not see the correct order. */
export function shuffleChunks(chunks: string[], random: () => number = Math.random): GrammarChunk[] {
  const items = shuffleList(chunks.map((text, index) => ({ id: `c${index}`, text })), random);
  const unchanged = items.every((item, index) => item.text === chunks[index]);
  if (unchanged && items.length > 1) {
    const first = items[0];
    items[0] = items[1];
    items[1] = first;
  }
  return items;
}

export function freshOrder(shuffled: GrammarChunk[]): OrderProgress {
  return { placed: [], pool: shuffled.map((chunk) => ({ ...chunk })) };
}

export function placeChunk(state: OrderProgress, id: string): OrderProgress {
  if (!state.pool.some((chunk) => chunk.id === id)) return state;
  return {
    placed: [...state.placed, id],
    pool: state.pool.filter((chunk) => chunk.id !== id),
  };
}

/** Put the last tapped part back. The remaining parts stay in their shuffled order. */
export function undoChunk(state: OrderProgress, shuffled: GrammarChunk[]): OrderProgress {
  if (!state.placed.length) return state;
  const placed = state.placed.slice(0, -1);
  const used = new Set(placed);
  return {
    placed,
    pool: shuffled.filter((chunk) => !used.has(chunk.id)),
  };
}

export function resetOrder(shuffled: GrammarChunk[]): OrderProgress {
  return freshOrder(shuffled);
}

export function placedTexts(placed: string[], shuffled: GrammarChunk[]): string[] {
  const byId = new Map(shuffled.map((chunk) => [chunk.id, chunk.text]));
  return placed.map((id) => byId.get(id) ?? '').filter((text) => text.length > 0);
}

export function sameOrder(placed: string[], correct: string[]): boolean {
  return placed.length === correct.length && placed.every((text, index) => text === correct[index]);
}

export function gradeChoice(item: GrammarChoice, selected: string): ItemGrade {
  const userAnswer = selected.trim();
  return {
    prompt: item.prompt,
    correct: userAnswer === item.correctAnswer,
    userAnswer: userAnswer || '—',
    correctAnswer: item.correctAnswer,
    explanation: item.explanation,
  };
}

export function gradeRewrite(item: GrammarRewrite, typed: string): ItemGrade {
  const userAnswer = typed.trim();
  return {
    prompt: item.prompt,
    correct: userAnswer.length > 0 && normalizeTypedAnswer(userAnswer) === normalizeTypedAnswer(item.correctAnswer),
    userAnswer: userAnswer || '—',
    correctAnswer: item.correctAnswer,
    explanation: item.explanation,
  };
}

export function gradeMatch(item: GrammarMatch, chosen: string[]): ItemGrade {
  const correct = chosen.length === item.right.length && chosen.every((text, index) => text === item.right[index]);
  return {
    prompt: item.prompt,
    correct,
    userAnswer: item.left.map((part, index) => `${part} ${chosen[index] ?? '—'}`).join(' / ') || '—',
    correctAnswer: item.left.map((part, index) => `${part} ${item.right[index]}`).join(' / '),
    explanation: item.explanation,
  };
}

export function grammarShownAnswer(item: GrammarItem): string {
  if (item.kind === 'order') return item.chunks.join(' ');
  if (item.kind === 'match') return item.left.map((part, index) => `${part} ${item.right[index]}`).join(' / ');
  return item.correctAnswer;
}

export function gradeGrammarItem(item: GrammarItem, answer: string | readonly string[]): ItemGrade {
  if (item.kind === 'order') return gradeOrder(item, Array.isArray(answer) ? [...answer] : []);
  if (item.kind === 'match') return gradeMatch(item, Array.isArray(answer) ? [...answer] : []);
  if (item.kind === 'rewrite') return gradeRewrite(item, Array.isArray(answer) ? String(answer[0] ?? '') : String(answer ?? ''));
  return gradeChoice(item, Array.isArray(answer) ? String(answer[0] ?? '') : String(answer ?? ''));
}

export function gradeOrder(item: GrammarOrder, chosen: string[]): ItemGrade {
  return {
    prompt: item.prompt,
    correct: sameOrder(chosen, item.chunks),
    userAnswer: chosen.join(' ') || '—',
    correctAnswer: item.chunks.join(' '),
    explanation: item.explanation,
  };
}
