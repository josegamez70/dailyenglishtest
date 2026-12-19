import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VHS_TAPES, dialogueText, gappedLine, tapesForLevel } from '../data/vhsTapes.ts';
import { markVhsSeen, readVhsProgress, stampLabel, VHS_PROGRESS_KEY } from '../vhsProgress.ts';
import { formatVhsClock, rewindMs, tapeDurationMs, turnIndexAt } from '../vhsPlayback.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the shelf has two tapes at each level', () => {
  assert.equal(VHS_TAPES.length, 6);
  assert.deepEqual(VHS_TAPES.map((tape) => tape.title), [
    'Last Boarding Call',
    'Coffee Shop Mix-Up',
    'Midnight Payphone',
    'The Missing Briefcase',
    'Neon Diner 1994',
    'Boardroom Twist',
  ]);
  for (const level of ['B1', 'B2', 'C1'] as const) {
    assert.equal(tapesForLevel(level).length, 2);
    assert.equal(tapesForLevel(level).every((tape) => tape.level === level), true);
  }
});

test('each tape is a complete four-act session', () => {
  for (const tape of VHS_TAPES) {
    assert.equal(tape.turns.length >= 6 && tape.turns.length <= 8, true, tape.id);
    assert.equal(tape.quiz.length, 4, tape.id);
    assert.equal(tape.grammar.length, 3, tape.id);
    assert.equal(tape.words.length >= 4 && tape.words.length <= 6, true, tape.id);
    assert.equal(tape.builder.length >= 3 && tape.builder.length <= 4, true, tape.id);
    const spoken = dialogueText(tape);
    const seconds = tapeDurationMs(tape.turns) / 1000;
    assert.equal(seconds >= 32 && seconds <= 48, true, `${tape.id} ${seconds}`);
    for (const item of tape.quiz) {
      assert.equal(item.options.length, 4, tape.id);
      assert.equal(item.answer >= 0 && item.answer < 4, true, tape.id);
      assert.equal(item.why.length > 8, true, tape.id);
    }
    for (const item of tape.grammar) {
      assert.equal(spoken.includes(item.line), true, item.line);
      assert.equal(item.line.toLowerCase().includes(item.answer.toLowerCase()), true, item.answer);
      assert.equal(item.options.includes(item.answer), true, item.answer);
      assert.equal(gappedLine(item).includes('____'), true, item.line);
      assert.equal(item.why.length > 8, true, tape.id);
    }
    for (const word of tape.words) {
      assert.equal(spoken.toLowerCase().includes(word.term.toLowerCase()) || word.quote.length > 0, true, word.term);
      assert.equal(word.meaning.length > 0, true, word.term);
    }
  }
});

test('tape progress and the rewind clock stay local', () => {
  const memory = new Map<string, string>();
  const store = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
  };
  assert.deepEqual(readVhsProgress(store), {});
  const saved = markVhsSeen('last-boarding-call', 9, 12, store);
  assert.equal(stampLabel(saved['last-boarding-call']), 'VISTA · 9/12');
  assert.equal(memory.get(VHS_PROGRESS_KEY)?.includes('last-boarding-call'), true);
  assert.equal(rewindMs(3200), 0);
  assert.equal(rewindMs(12000), 7000);
  assert.equal(formatVhsClock(12000), '00:12');
  const tape = VHS_TAPES[0];
  assert.equal(turnIndexAt(tape.turns, 0), 0);
  assert.equal(turnIndexAt(tape.turns, tapeDurationMs(tape.turns)), tape.turns.length - 1);
});

test('videoclub is reachable without a new database table', () => {
  const app = read('../App.tsx');
  const shell = read('../components/AppShell.tsx');
  const page = read('../components/VideoclubPage.tsx');
  const toml = read('../netlify.toml');
  const landing = read('../components/Landing.tsx');
  assert.match(app, /\/videoclub/);
  assert.match(app, /path === '\/videoclub' && !account.signedIn/);
  assert.match(shell, /label: 'Videoclub VHS'/);
  assert.match(toml, /from = "\/videoclub"/);
  assert.match(landing, /href="\/videoclub"/);
  assert.match(page, /speechSynthesis/);
  assert.match(page, /AnswerFeedback/);
  assert.match(page, /stashShareWords/);
  assert.match(page, /saveVocabularyWord/);
  assert.match(page, /Pasar al Quiz/);
  assert.match(page, /SUBS ON/);
  assert.match(page, /INSERT VHS/);
  assert.match(page, /PAUSE ❚❚/);
  assert.match(page, /REW ◀◀/);
  assert.match(page, /vhs-btn-primary/);
  assert.match(page, /Crear cuenta gratis/);
  const css = read('../videoclub.css');
  assert.match(css, /flex-direction:\s*column/);
  assert.match(css, /width:\s*240px/);
  assert.match(css, /#39ff14/);
  assert.match(css, /html\[data-theme="retro95"\] \.vhs-step/);
  assert.match(css, /border-radius:\s*0/);
  assert.equal(page.includes('supabase'), false);
});
