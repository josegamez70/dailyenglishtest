import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { helpPageFromPath } from '../helpContent.ts';
import { LEARNER_HELP_PATH, learnerHelpCopy, learnerHelpPageFromPath } from '../learnerHelp.ts';

const FORBIDDEN = /\b(free|unlimited|premium|price|pricing|€|euro|certif)/i;

test('learner guide is its own public path', () => {
  assert.equal(LEARNER_HELP_PATH, '/learn');
  assert.equal(learnerHelpPageFromPath('/learn'), true);
  assert.equal(learnerHelpPageFromPath('/learn/'), true);
  assert.equal(learnerHelpPageFromPath('/learner'), false);
  assert.equal(learnerHelpPageFromPath('/help'), false);
  assert.equal(helpPageFromPath('/learn'), false);
});

test('learner guide covers the live individual menu and makes no sales claims', () => {
  const en = learnerHelpCopy('en');
  const es = learnerHelpCopy('es');
  assert.equal(en.kicker, 'For learners');
  assert.equal(en.heading, 'How it works');
  assert.equal(es.kicker, 'Para alumnos');
  assert.equal(es.heading, 'Cómo funciona');
  assert.deepEqual(en.steps.map((step) => step.id), es.steps.map((step) => step.id));
  assert.deepEqual(en.steps.map((step) => step.id), [
    'signin', 'profile', 'level', 'practice', 'grammar', 'vocab', 'saved', 'tasks', 'challenge', 'scoreboard', 'legends', 'share', 'progress',
  ]);
  assert.equal(en.faq.length, 0);
  const text = en.steps.map((step) => `${step.title}. ${step.body}`).join('\n');
  for (const label of [
    'Send link', 'Profile', 'Retro 95', 'Editorial', 'Dark', 'System', 'Reading / Listening',
    'Start Learning', 'Generate Exercise', 'Text', 'Dialogue', 'Grammar', 'Fill in the blanks', 'Phrasal verbs',
    'Put in order', 'Save word', 'Vocabulary builder', 'Flashcards', 'Quiz', 'Saved lessons',
    'Tasks', 'Task packs', 'Daily challenge', 'Scoreboard', 'Today', 'Yesterday', 'Most exercises',
    'Highest %', 'Retro Legends', 'Share', 'WhatsApp', 'My progress', 'Download PDF',
  ]) {
    assert.match(text, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(text, /not an official exam/);
  assert.match(text, /do not guarantee a result/);
  assert.equal(FORBIDDEN.test(text), false);
  assert.equal(FORBIDDEN.test(es.steps.map((step) => step.body).join(' ')), false);
  assert.equal(FORBIDDEN.test(en.intro), false);
});

test('every learner step has a real screenshot in both languages', () => {
  const en = learnerHelpCopy('en');
  const es = learnerHelpCopy('es');
  assert.deepEqual(en.steps.map((step) => step.image), es.steps.map((step) => step.image));
  for (const step of en.steps) {
    assert.match(step.image, /^\/guide\/learner-[a-z]+\.webp$/);
    const file = new URL(`../public${step.image}`, import.meta.url);
    assert.equal(existsSync(file), true, step.image);
    const bytes = readFileSync(file);
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.equal(bytes.subarray(12, 16).toString('ascii'), 'VP8 ');
    assert.equal(step.imageWidth, bytes.readUInt16LE(26) & 0x3fff);
    assert.equal(step.imageHeight, bytes.readUInt16LE(28) & 0x3fff);
    assert.ok(step.imageAlt.length > 12);
  }
  for (let index = 0; index < en.steps.length; index += 1) {
    assert.notEqual(en.steps[index].imageAlt, es.steps[index].imageAlt);
  }
});

test('individuals open the learner guide and academy owners keep theirs', () => {
  const shell = readFileSync(new URL('../components/AppShell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /showAcademy \? '\/help' : '\/learn'/);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /learnerHelpPageFromPath/);
  assert.match(app, /<HelpPage audience="learner" \/>/);
  const landing = readFileSync(new URL('../components/Landing.tsx', import.meta.url), 'utf8');
  assert.match(landing, /href="\/learn">For learners/);
  assert.match(landing, /href="\/help">How academies work/);
  assert.match(landing, /https:\/\/www\.trustpilot\.com\/review\/dailyenglishtest\.es/);
  assert.match(landing, /target="_blank"/);
  assert.match(landing, /rel="noopener noreferrer"/);
  assert.match(landing, /Used Daily English Test\? Leave us a review on Trustpilot/);
  assert.match(landing, /¿Has usado Daily English Test\? Déjanos tu opinión en Trustpilot/);
  assert.match(landing, /alt="Trustpilot"/);
  assert.match(landing, /trustpilot-logo-black\.svg/);
  assert.match(landing, /trustpilot-logo-white\.svg/);
  assert.equal(landing.includes('★'), false);
  assert.equal(/trustscore|review count/i.test(landing), false);
  const black = readFileSync(new URL('../public/trustpilot-logo-black.svg', import.meta.url), 'utf8');
  const white = readFileSync(new URL('../public/trustpilot-logo-white.svg', import.meta.url), 'utf8');
  assert.match(black, /fill="#00b67a"/);
  assert.match(black, /fill="#191919"/);
  assert.match(white, /fill="#00b67a"/);
  assert.match(white, /fill="#fff"/);
  const redirects = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(redirects, /from = "\/learn"/);
});
