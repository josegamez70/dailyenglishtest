import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CUSTOM_TOPIC_DAILY_LIMIT,
  customTopicAllowanceLine,
  customTopicDayKey,
  customTopicLimitMessage,
  customTopicLimitSentence,
  customTopicRemaining,
} from '../freeLessons.ts';
import { madridDayKey } from '../tasks.ts';

test('a typed custom topic is limited to one exercise on the Madrid day', () => {
  assert.equal(CUSTOM_TOPIC_DAILY_LIMIT, 1);
  assert.equal(customTopicRemaining(0), 1);
  assert.equal(customTopicRemaining(1), 0);
  assert.equal(customTopicRemaining(5), 0);
  assert.equal(customTopicAllowanceLine(1), '1 custom topic per day. 1 left today.');
  assert.equal(customTopicAllowanceLine(0), '1 custom topic per day. 0 left today.');
  assert.equal(customTopicAllowanceLine(null), '1 custom topic per day.');
  assert.match(customTopicLimitMessage(), /today's custom topic/);
  assert.doesNotMatch(customTopicLimitMessage(), /custom topics/);
  assert.match(customTopicLimitMessage(), /Choose a topic from the list, or Any topic/);
  assert.match(customTopicLimitMessage(5), /today's 5 custom topics/);
});

test('the custom topic day matches the Madrid day already used for tasks', () => {
  const samples = [
    new Date('2026-12-02T22:30:00.000Z'),
    new Date('2026-12-02T22:59:00.000Z'),
    new Date('2026-06-21T12:00:00.000Z'),
  ];
  for (const now of samples) {
    assert.equal(customTopicDayKey(now), madridDayKey(now));
  }
});

test('the guide, terms, and pricing use the same daily custom-topic limit', () => {
  assert.match(customTopicLimitSentence('en'), new RegExp(`limited to ${CUSTOM_TOPIC_DAILY_LIMIT} a day`));
  assert.match(customTopicLimitSentence('en'), /Madrid day/);
  assert.match(customTopicLimitSentence('en'), /saved bank/);
  assert.match(customTopicLimitSentence('es'), new RegExp(`limitado a ${CUSTOM_TOPIC_DAILY_LIMIT} al día`));
  assert.match(customTopicLimitSentence('es'), /día de Madrid/);
  for (const name of ['helpContent.ts', 'components/LegalPages.tsx', 'components/PricingPanel.tsx']) {
    const source = readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
    assert.match(source, /customTopicLimitSentence/);
    assert.equal(source.includes('limited to 5 a day'), false);
    assert.equal(source.includes('limitado a 5 al día'), false);
    assert.equal(source.includes('Live lessons are limited to 5'), false);
  }
});

test('the server still sends the daily limit into the existing Madrid counter', () => {
  const source = readFileSync(new URL('../api/generate.ts', import.meta.url), 'utf8');
  assert.match(source, /admin\.rpc\('take_custom_topic', \{ uid: userId, day_limit: limit \}\)/);
  assert.match(source, /customTopicDayKey\(\)/);
  assert.match(source, /code: 'custom_topic_limit'/);
  const grammar = source.slice(source.indexOf('async function createGrammarSet'));
  const reserved = grammar.indexOf('reserveCustomTopic');
  const produced = grammar.indexOf('produceGrammar');
  assert.ok(reserved > 0 && reserved < produced);
  assert.match(grammar, /!grammarUsesBank\(request\.topic\)/);
});

test('reading and listening open on Any topic, and Grammar shows the same custom-topic line', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const grammar = readFileSync(new URL('../components/GrammarPage.tsx', import.meta.url), 'utf8');
  assert.match(app, /topic: WILDCARD_TOPIC/);
  assert.equal(app.includes("topic: TOPICS[0].value"), false);
  assert.match(app, /setCustomTopicText\(''\)/);
  assert.match(grammar, /customTopicAllowanceLine\(customTopicsLeft\)/);
  assert.match(grammar, /if \(!launch\) setTopic\(''\)/);
  assert.match(grammar, /loadCustomTopicAllowance/);
});
