import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGrammarPrompt } from '../grammarSet.ts';
import {
  B1_BLANK_TARGETS,
  B2_BLANK_TARGETS,
  B2_PHRASALS,
  BASIC_PHRASALS,
  C1_BLANK_TARGETS,
  C1_PHRASALS,
  phrasalMeaning,
  pickGrammarTargets,
  readSeenTargets,
  rememberSeenTargets,
} from '../grammarPools.ts';

test('the curated pools are at least three times the previous lists', () => {
  assert.ok(BASIC_PHRASALS.size >= 44 * 3, `B1 phrasal ${BASIC_PHRASALS.size}`);
  assert.ok(B2_PHRASALS.size >= 129 * 3, `B2 phrasal ${B2_PHRASALS.size}`);
  assert.ok(C1_PHRASALS.size >= 140 * 3, `C1 phrasal ${C1_PHRASALS.size}`);
  assert.ok(B1_BLANK_TARGETS.length >= 50 * 3, `B1 blanks ${B1_BLANK_TARGETS.length}`);
  assert.ok(B2_BLANK_TARGETS.length >= 56 * 3, `B2 blanks ${B2_BLANK_TARGETS.length}`);
  assert.ok(C1_BLANK_TARGETS.length >= 60 * 3, `C1 blanks ${C1_BLANK_TARGETS.length}`);
  for (const phrase of [...BASIC_PHRASALS, ...B2_PHRASALS, ...C1_PHRASALS]) {
    assert.ok(phrasalMeaning(phrase).length > 2, phrase);
  }
});

test('a set samples unseen targets and does not repeat one', () => {
  const seen = B1_BLANK_TARGETS.slice(0, 20);
  const picked = pickGrammarTargets({ level: 'B1', exercise: 'blanks', seen, count: 6, random: () => 0.3 });
  assert.equal(picked.length, 6);
  assert.equal(new Set(picked).size, 6);
  for (const target of picked) {
    assert.equal(B1_BLANK_TARGETS.includes(target), true);
    assert.equal(seen.includes(target), false);
  }
  const again = pickGrammarTargets({ level: 'B1', exercise: 'blanks', seen, count: 6, random: () => 0.3 });
  assert.deepEqual(again, picked);
  const covered = pickGrammarTargets({
    level: 'B2',
    exercise: 'phrasal',
    seen: [...B2_PHRASALS],
    count: 8,
    random: () => 0.4,
  });
  assert.equal(covered.length, 8);
  assert.equal(new Set(covered).size, 8);
});

test('seen targets stay in local storage and the prompt is told to use the sample', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  };
  assert.deepEqual(readSeenTargets(storage, 'B1', 'blanks'), []);
  rememberSeenTargets(storage, 'B1', 'blanks', ['present simple for habits', 'can for present ability']);
  assert.deepEqual(readSeenTargets(storage, 'B1', 'blanks'), ['present simple for habits', 'can for present ability']);
  const prompt = buildGrammarPrompt({
    level: 'B1',
    exercise: 'blanks',
    topic: '',
    targets: ['present simple for habits', 'can for present ability'],
  }, undefined, { seed: 1 });
  assert.match(prompt, /present simple for habits/);
  assert.match(prompt, /can for present ability/);
  assert.match(prompt, /Use each structure at most once/);
});
