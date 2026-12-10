import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildVocabQuiz,
  vocabQuizWhy,
  fillVocabSpanish,
  filterVocabulary,
  flashcardGloss,
  flashcardMeaningChoices,
  uniqueSavedWords,
  practiceOffers,
  practiceRound,
  practiceSlice,
  sortVocabStats,
  normalizeTerm,
  sourceLabel,
  sentenceWith,
  rowsWithSaved,
  savedMatchKeys,
  lessonWordSaved,
  matchedSavedTerm,
  readCachedVocabSpanish,
  shuffleItems,
  termKey,
  vocabSpanishGaps,
  writeCachedVocabSpanish,
  VOCAB_QUIZ_MIN,
  type SavedWord,
} from '../vocabulary.ts';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function word(term: string, meaning: string, source: SavedWord['sourceType'] = 'reading'): SavedWord {
  return {
    id: term,
    term,
    meaning,
    example: `${term} is in a sentence.`,
    spanishTerm: '',
    spanishMeaning: '',
    spanishExample: '',
    sourceType: source,
    lessonTitle: 'Daily Life',
    topic: 'Daily Life',
    level: 'Beginner',
    createdAt: '2026-11-14T10:00:00.000Z',
    correctCount: 0,
    wrongCount: 0,
  };
}

test('a saved term ignores case and extra spaces', () => {
  assert.equal(normalizeTerm('  Fresh  bread '), 'Fresh bread');
  assert.equal(termKey('  Market '), termKey('market'));
  assert.equal(sentenceWith('Anna walks to the market. She buys bread.', 'Market'), 'Anna walks to the market.');
});

test('a lesson word is already saved when only the base form is in the builder', () => {
  const saved = savedMatchKeys(['Wake up', 'Teasing']);
  assert.equal(lessonWordSaved(saved, 'wakes up'), true);
  assert.equal(lessonWordSaved(saved, 'teased'), true);
  assert.equal(lessonWordSaved(saved, 'market'), false);
  assert.equal(matchedSavedTerm(['Wake up', 'city'], 'wakes up'), 'Wake up');
});

test('search and source filters keep the matching words', () => {
  const items = [word('market', 'A place to buy food.'), word('train', 'A vehicle on rails.', 'listening')];
  assert.equal(filterVocabulary(items, 'rails', 'all').length, 1);
  assert.equal(filterVocabulary(items, '', 'listening')[0].term, 'train');
  assert.equal(filterVocabulary(items, 'food', 'listening').length, 0);
  assert.equal(sourceLabel('lookup'), 'From popup');
  const page = readFileSync(new URL('../components/VocabularyPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /id="vocab-filter"/);
  assert.match(page, /useState<SourceFilter>\('all'\)/);
  assert.match(page, /\['lookup', 'From popup'\]/);
  assert.match(page, /uniqueSavedWords\(rows\)/);
  assert.match(page, /\{label\} \(\{filterVocabulary\(listed, '', id\)\.length\}\)/);
  const doubled = [word('Market', 'A place.'), word('market', 'Another place.', 'listening'), word('train', 'A vehicle on rails.', 'listening')];
  assert.equal(uniqueSavedWords(doubled).map((item) => item.term).join(','), 'Market,train');
  assert.equal(filterVocabulary(uniqueSavedWords(doubled), '', 'all').length, 2);
  assert.equal(filterVocabulary(uniqueSavedWords(doubled), '', 'listening').length, 1);
  assert.equal(filterVocabulary(uniqueSavedWords(doubled), '', 'reading').length, 1);
  assert.equal(page.includes('Word lookup'), false);
  assert.match(page, /rows\.length === 0/);
  assert.match(page, /No words match this search or filter\./);
  assert.match(page, /Clear search and filters/);
  assert.match(page, /setQuery\(''\); setSource\('all'\)/);
  assert.match(page, /defineSearchText/);
  assert.match(page, /No meaning found for/);
  assert.match(page, /sourceType: 'lookup'/);
  assert.match(page, /500/);
});

test('practice size hides duplicate sets and keeps a quiz at four words', () => {
  const eight = Array.from({ length: 8 }, (_, index) => ({
    ...word(`w${index}`, 'a meaning'),
    createdAt: `2026-11-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
  }));
  const cards = practiceOffers(eight, 'cards').filter((offer) => !offer.hidden);
  assert.deepEqual(cards.map((offer) => offer.id), ['last10', 'half']);
  assert.equal(cards.find((offer) => offer.id === 'last10')?.label, 'Last 8 added');
  assert.equal(cards.find((offer) => offer.id === 'half')?.count, 4);
  assert.equal(practiceSlice(eight, 'last10').length, 8);
  const fifteenWords = Array.from({ length: 15 }, (_, index) => word(`p${index}`, 'a meaning'));
  const roundA = practiceRound(fifteenWords, seeded(1));
  const roundB = practiceRound(fifteenWords, seeded(99));
  assert.equal(roundA.length, 10);
  assert.equal(roundB.length, 10);
  assert.notEqual(roundA.map((item) => item.term).join(), roundB.map((item) => item.term).join());
  assert.equal(practiceRound(eight, seeded(1)).length, 8);
  const twenty = Array.from({ length: 20 }, (_, index) => ({
    ...word(`t${index}`, 'a meaning'),
    createdAt: `2026-10-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
  }));
  const wide = practiceOffers(twenty, 'cards').filter((offer) => !offer.hidden).map((offer) => offer.id);
  assert.deepEqual(wide, ['last10', 'all']);
  const fifteen = Array.from({ length: 15 }, (_, index) => ({
    ...word(`f${index}`, 'a meaning'),
    createdAt: `2026-09-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
  }));
  const mid = practiceOffers(fifteen, 'cards').filter((offer) => !offer.hidden);
  assert.deepEqual(mid.map((offer) => [offer.id, offer.count]), [['last10', 10], ['half', 8], ['all', 15]]);
  const six = eight.slice(0, 6);
  const quiz = practiceOffers(six, 'quiz');
  assert.equal(quiz.find((offer) => offer.id === 'half')?.disabled, true);
  assert.equal(quiz.find((offer) => offer.id === 'all')?.disabled, false);
  const one = [word('only', 'one')];
  assert.deepEqual(practiceOffers(one, 'cards').filter((offer) => !offer.hidden).map((offer) => offer.id), ['last10']);
  assert.equal(practiceOffers(one, 'cards').find((offer) => offer.id === 'last10')?.label, 'Last 1 added');
  const tested = sortVocabStats([
    { ...word('new', 'n'), createdAt: '2026-12-02T00:00:00.000Z' },
    { ...word('old-tested', 'o'), createdAt: '2026-01-01T00:00:00.000Z', correctCount: 2 },
    { ...word('fresh', 'f'), createdAt: '2026-12-03T00:00:00.000Z', lastTestedAt: '2026-12-09T00:00:00.000Z' },
    { ...word('earlier', 'e'), createdAt: '2026-12-04T00:00:00.000Z', lastTestedAt: '2026-12-01T00:00:00.000Z' },
  ]);
  assert.deepEqual(tested.map((item) => item.term), ['fresh', 'earlier', 'new', 'old-tested']);
  const sql = readFileSync(new URL('../supabase/migrations/20261217_saved_vocabulary_last_tested.sql', import.meta.url), 'utf8');
  assert.match(sql, /ALTER TABLE public\.saved_vocabulary ADD COLUMN IF NOT EXISTS last_tested_at timestamptz NULL;/);
  const store = readFileSync(new URL('../vocabularyStore.ts', import.meta.url), 'utf8');
  assert.match(store, /isMissingColumn\(saved\.error, 'last_tested_at'\)/);
  assert.match(store, /last_tested_at: testedAt/);
});

test('the quiz is built only from saved words and needs four of them', () => {
  const three = [word('a', 'one'), word('b', 'two'), word('c', 'three')];
  assert.equal(buildVocabQuiz(three, () => 0), null);
  const four = [...three, word('d', 'four')];
  const quiz = buildVocabQuiz(four, () => 0);
  assert.ok(quiz);
  assert.equal(quiz?.length, VOCAB_QUIZ_MIN);
  const dozen = Array.from({ length: 12 }, (_, index) => word(`q${index}`, `meaning ${index}`));
  assert.equal(buildVocabQuiz(dozen, () => 0)?.length, 10);
  assert.equal(buildVocabQuiz(dozen, () => 0, dozen.length)?.length, 12);
  for (const question of quiz ?? []) {
    assert.equal(question.choices.includes(question.answer), true);
    assert.equal(new Set(question.choices).size, question.choices.length);
    assert.match(question.explanation, new RegExp(question.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.equal(question.explanation.includes('gemini'), false);
  }
  assert.equal(vocabQuizWhy('wake up', 'to stop sleeping · to become alert', true), '“wake up” means to stop sleeping.');
  assert.equal(vocabQuizWhy('wake up', 'to stop sleeping', false), '“to stop sleeping” is the meaning of “wake up”.');
  assert.equal(vocabQuizWhy('strife', 'Hard work . More words follow. · another sense', true), '“strife” means Hard work.');
  const page = readFileSync(new URL('../components/VocabularyPage.tsx', import.meta.url), 'utf8');
  const pageQuiz = page.slice(page.indexOf('function Quiz'), page.indexOf('export function VocabularyPage'));
  assert.match(pageQuiz, /Exercise complete!|ExerciseComplete/);
  assert.match(pageQuiz, /Your answer/);
  assert.match(pageQuiz, /Correct answer/);
  assert.match(pageQuiz, /Why: /);
  assert.match(pageQuiz, /SpanishWhy/);
  assert.match(pageQuiz, /if \(locked\) return/);
  assert.match(pageQuiz, /playEffect\(right \? 'correct' : 'wrong', retro\)/);
  assert.equal(pageQuiz.includes('onNew={onExit}'), false);
  const effects = readFileSync(new URL('../effects.ts', import.meta.url), 'utf8');
  assert.match(effects, /if \(!soundEffectsEnabled\(\)\) return;/);
  assert.equal(page.includes('gemini'), false);
  assert.equal(page.includes('generateStory'), false);
  const sql = readFileSync(new URL('../supabase/migrations/20261121_saved_vocabulary.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public.saved_vocabulary/);
  assert.match(sql, /user_id uuid not null references auth.users/);
  assert.match(sql, /unique index if not exists saved_vocabulary_user_term_uidx/);
  assert.match(sql, /lower\(term\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /auth.uid\(\) = user_id/);
  const shell = readFileSync(new URL('../components/AppShell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /Vocabulary builder/);
  assert.equal(shell.includes('My vocabulary'), false);
  const menu = shell.slice(shell.indexOf('baseItems'), shell.indexOf('function NavLinks'));
  assert.ok(menu.indexOf("label: 'Grammar'") < menu.indexOf("label: 'Vocabulary builder'"));
  assert.ok(menu.indexOf("label: 'Vocabulary builder'") < menu.indexOf("label: 'Tasks'"));
  const netlify = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(netlify, /from = "\/vocabulary"/);
  const list = readFileSync(new URL('../components/KeyVocabularyList.tsx', import.meta.url), 'utf8');
  assert.match(list, /type="checkbox"/);
  assert.match(list, /bg-blue-700/);
  assert.equal(list.includes('pendingKey === key'), false);
  const store = readFileSync(new URL('../vocabularyStore.ts', import.meta.url), 'utf8');
  const commit = store.slice(store.indexOf('async function commitVocabulary'));
  assert.ok(commit.indexOf('rowsWithSaved') < commit.indexOf('await persist'));
  assert.equal(rowsWithSaved([], {
    term: 'market',
    meaning: 'A place to buy food.',
    example: '',
    sourceType: 'reading',
    lessonTitle: 'Daily Life',
    topic: 'Daily Life',
    level: 'Beginner',
  }, true)[0].term, 'market');
  assert.equal(rowsWithSaved([{
    id: '1',
    term: 'market',
    meaning: 'A place to buy food.',
    example: '',
    spanishTerm: 'mercado',
    spanishMeaning: '',
    spanishExample: '',
    sourceType: 'reading',
    lessonTitle: '',
    topic: '',
    level: '',
    createdAt: '',
    correctCount: 0,
    wrongCount: 0,
  }], {
    term: 'market',
    meaning: '',
    example: '',
    sourceType: 'reading',
    lessonTitle: '',
    topic: '',
    level: '',
  }, false).length, 0);
  const popup = readFileSync(new URL('../components/DefinedText.tsx', import.meta.url), 'utf8');
  assert.match(popup, /Save word/);
  assert.match(popup, /Sign in to save/);
});

test('shuffle keeps every word', () => {
  const items = ['market', 'train', 'fresh', 'leave'];
  const shuffled = shuffleItems(items, () => 0.99);
  assert.deepEqual([...shuffled].sort(), [...items].sort());
});

test('a saved word keeps popup Spanish and translates only the missing lines once', async () => {
  const kept = rowsWithSaved([word('market', 'A place to buy food.')], {
    term: 'market',
    meaning: 'A place to buy food.',
    example: 'Anna walks to the market.',
    spanishTerm: 'mercado',
    sourceType: 'reading',
    lessonTitle: 'Daily Life',
    topic: 'Daily Life',
    level: 'Beginner',
  }, true)[0];
  assert.equal(kept.spanishTerm, 'mercado');
  assert.deepEqual(vocabSpanishGaps(kept), ['meaning', 'example']);
  const asked: string[] = [];
  const filled = await fillVocabSpanish(kept, async (text) => {
    asked.push(text);
    if (text.startsWith('A place')) return 'Un lugar donde se compra comida.';
    if (text.startsWith('Anna')) return 'Ana va al mercado.';
    return 'mercado';
  });
  assert.deepEqual(asked, ['A place to buy food.', 'Anna walks to the market.']);
  assert.equal(filled.term, 'mercado');
  assert.equal(filled.meaning, 'Un lugar donde se compra comida.');
  assert.equal(filled.example, 'Ana va al mercado.');
  assert.equal(filled.complete, true);
  const again = await fillVocabSpanish({
    ...kept,
    spanishMeaning: filled.meaning,
    spanishExample: filled.example,
  }, async () => {
    throw new Error('already stored');
  });
  assert.equal(again.complete, true);
  assert.equal(again.term, 'mercado');
  const page = readFileSync(new URL('../components/VocabularyPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /English/);
  assert.match(page, /Español/);
  assert.match(page, /vocab-lang/);
  assert.match(page, /vocab-more/);
  assert.match(page, /translateToSpanish/);
  assert.match(page, /saveVocabularySpanish/);
  const popup = readFileSync(new URL('../components/DefinedText.tsx', import.meta.url), 'utf8');
  assert.match(popup, /spanishTerm: entry\?\.spanish \|\| ''/);
  const store = readFileSync(new URL('../vocabularyStore.ts', import.meta.url), 'utf8');
  assert.match(store, /spanish_term/);
  assert.match(store, /isMissingColumn\(result\.error, 'spanish_term'\)/);
  assert.match(store, /isMissingColumn\(saved\.error, 'spanish_term'\)/);
  const sql = readFileSync(new URL('../supabase/migrations/20261202_saved_vocabulary_spanish.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists spanish_term/);
  assert.match(sql, /add column if not exists spanish_meaning/);
  assert.match(sql, /add column if not exists spanish_example/);
  const css = readFileSync(new URL('../phase2.css', import.meta.url), 'utf8');
  assert.match(css, /\.vocab-lang button \{[^}]*min-height:\s*2\.75rem/);
  assert.match(css, /button\.vocab-more \{[^}]*min-height:\s*2\.75rem/);
  const practiceStart = page.indexOf('className="vocab-practice');
  const hintAt = page.indexOf('id="vocab-quiz-hint"');
  const practice = page.slice(practiceStart, hintAt);
  assert.match(practice, /Flashcards/);
  assert.match(practice, />\s*Quiz\s*</);
  assert.match(practice, /<\/div>\s*\{!quizReady && <p\s*$/);
  assert.ok(practiceStart < hintAt);
  assert.match(css, /html\[data-theme="retro95"\] \.vocab-practice > button\.quiz-advance \{[^}]*margin-top:\s*0 !important/);
  assert.match(css, /html\[data-theme="retro95"\] \.vocab-card,\s*html\[data-theme="retro95"\] \.phase2-lift \{[^}]*background-color:\s*#fff !important;[^}]*color:\s*#000 !important/);
});

test('a flashcard meaning check uses a short gloss and two other saved words', () => {
  const card = word('harbour', 'A harbour where ships load and unload goods for trade across the sea, usually with cranes.');
  const others = [
    word('satchel', 'A small bag for carrying books or personal things.'),
    word('violin', 'A musical instrument with four strings, played with a bow.'),
    word('meadow', 'A field of grass.'),
  ];
  assert.equal(flashcardGloss(card.meaning), 'A harbour where ships load and unload goods');
  assert.ok(flashcardGloss(card.meaning).split(/\s+/).length <= 8);
  const choices = flashcardMeaningChoices(card, others, () => 0);
  assert.equal(choices.length, 3);
  assert.equal(choices.filter((choice) => choice.correct).length, 1);
  const lengths = choices.map((choice) => choice.text.split(/\s+/).length);
  assert.ok(Math.max(...lengths) - Math.min(...lengths) <= 2);
  assert.equal(flashcardMeaningChoices(word('only', 'A single thing.'), [], () => 0).length, 0);
  assert.equal(flashcardMeaningChoices(word('only', 'A single thing.'), [word('pair', 'Two things together.')], () => 0).length, 2);
  const page = readFileSync(new URL('../components/VocabularyPage.tsx', import.meta.url), 'utf8');
  const cards = page.slice(page.indexOf('function Flashcards'), page.indexOf('function Quiz'));
  assert.match(cards, /flashcardMeaningChoices/);
  assert.doesNotMatch(cards, />\s*Shuffle\s*</);
});

test('a flashcard gloss stops at a natural phrase instead of a dangling word', () => {
  assert.equal(
    flashcardGloss('A large body of ice which flows under its own weight.'),
    'A large body of ice',
  );
  assert.equal(
    flashcardGloss('A case of translucent or transparent material made to hold something.'),
    'A case of translucent or transparent material',
  );
  assert.equal(
    flashcardGloss('A bag or case with one or two shoulder straps for carrying books.'),
    'A bag or case',
  );
  assert.equal(
    flashcardGloss('A piece of artwork created by placing small pieces of glass together.'),
    'A piece of artwork',
  );
  assert.equal(
    flashcardGloss('A report prepared by the team for the meeting.'),
    'A report',
  );
  assert.equal(
    flashcardGloss('Cheerful students finish homework quietly today outdoors together now.'),
    'Cheerful students finish homework quietly today outdoors together now',
  );
  const dangling = /\b(a|an|the|of|to|for|with|and|or|in|on|at|by|under|which|that|who|one|two|made|used)$/i;
  for (const meaning of [
    'A large body of ice which flows under its own weight.',
    'A case of translucent or transparent material made to hold something.',
    'A bag or case with one or two shoulder straps for carrying books.',
  ]) {
    assert.doesNotMatch(flashcardGloss(meaning), dangling);
  }
  const card = word('glacier', 'A large body of ice which flows under its own weight.');
  const others = [
    word('case', 'A case of translucent or transparent material made to hold something.'),
    word('bag', 'A bag or case with one or two shoulder straps for carrying books.'),
    word('violin', 'A musical instrument with four strings, played with a bow.'),
  ];
  const choices = flashcardMeaningChoices(card, others, () => 0);
  assert.equal(choices.length, 3);
  assert.equal(choices.find((choice) => choice.correct)?.text, 'A large body of ice');
  const lengths = choices.map((choice) => choice.text.split(/\s+/).length);
  assert.ok(Math.max(...lengths) - Math.min(...lengths) <= 2, lengths.join(','));
  for (const choice of choices) {
    assert.doesNotMatch(choice.text, dangling);
    assert.doesNotMatch(choice.text, /which flows|material made|one or two/);
  }
  const wide = flashcardMeaningChoices(card, others.slice(0, 2), () => 0);
  assert.deepEqual(wide.map((choice) => choice.text).sort(), [
    'A bag or case',
    'A case of translucent or transparent material',
    'A large body of ice',
  ]);
  const fitted = flashcardMeaningChoices(
    word('field', 'A field of grass.'),
    [
      word('satchel', 'A small bag for carrying books or personal things.'),
      word('tool', 'A tool.'),
    ],
    () => 0,
  );
  assert.equal(fitted.find((choice) => choice.correct)?.text, 'A field of grass');
  assert.ok(fitted.some((choice) => choice.text === 'A small bag'));
  const fittedLengths = fitted.map((choice) => choice.text.split(/\s+/).length);
  assert.ok(Math.max(...fittedLengths) - Math.min(...fittedLengths) <= 2, fittedLengths.join(','));
});

test('a flashcard definition can show a cached Spanish line without asking again', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  };
  assert.equal(readCachedVocabSpanish(storage, 'market', 'A place to buy food.'), '');
  writeCachedVocabSpanish(storage, 'market', 'A place to buy food.', 'Un lugar donde se compra comida.');
  assert.equal(readCachedVocabSpanish(storage, 'Market', 'A place to buy food.'), 'Un lugar donde se compra comida.');
  assert.equal(readCachedVocabSpanish(storage, 'market', 'A different meaning.'), '');
  const page = readFileSync(new URL('../components/VocabularyPage.tsx', import.meta.url), 'utf8');
  const cards = page.slice(page.indexOf('function Flashcards'), page.indexOf('function Quiz'));
  assert.match(cards, /Ver en español/);
  assert.match(cards, /Hide Spanish/);
  assert.match(cards, /readCachedVocabSpanish/);
  assert.match(cards, /writeCachedVocabSpanish/);
  assert.match(cards, /Translating\.\.\./);
  assert.match(cards, /I knew it/);
  assert.match(cards, /Again/);
  const generate = readFileSync(new URL('../api/generate.ts', import.meta.url), 'utf8');
  const translateAt = generate.indexOf("defineRequest && 'translate' in defineRequest");
  const lessonAt = generate.indexOf('if (grammarRequest || params?.stage === \'story\')');
  assert.ok(translateAt > 0 && translateAt < lessonAt);
});
