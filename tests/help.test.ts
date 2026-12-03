import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { formatEuro, PUBLIC_PLANS, VAT_PERCENT } from '../billingPlans.ts';
import {
  HELP_CONTACT,
  HELP_FAQ,
  HELP_STEPS,
  helpCopy,
  helpLangFromSearch,
  helpPageFromPath,
  helpParts,
  helpPlainText,
  helpVisibleText,
  readHelpLang,
} from '../helpContent.ts';

test('help path matches /help and ignores other routes', () => {
  assert.equal(helpPageFromPath('/help'), true);
  assert.equal(helpPageFromPath('/help/'), true);
  assert.equal(helpPageFromPath('/helper'), false);
  assert.equal(helpPageFromPath('/admin/pilots'), false);
  assert.equal(helpPageFromPath('/'), false);
});

test('how-to is a short numbered guide', () => {
  assert.equal(HELP_STEPS.length, 6);
  assert.deepEqual(HELP_STEPS.map((step) => step.id), ['signin', 'create', 'invite', 'join', 'progress', 'pdf']);
});

test('help text follows the live academy behaviour', () => {
  const text = helpVisibleText();
  assert.match(text, /My academy/);
  assert.match(text, /\/join\?code=/);
  assert.match(text, /Link copied\./);
  assert.match(text, /6 to 8 letters or numbers/);
  assert.match(text, /Academy owners/);
  assert.match(text, /Send academy link/);
  assert.match(text, /Open my academy/);
  assert.match(text, /Join this academy/);
  assert.equal(text.includes('Join {academy name}?'), false);
  assert.match(text, /labeled Student/);
  assert.match(text, /Download PDF/);
  assert.match(text, /My progress/);
  assert.match(text, /Saved lessons/);
  assert.match(text, /latest 10 reading and listening lessons/);
  assert.match(text, /latest 10 grammar sets/);
  assert.match(text, /Filters show All, Reading, Listening, or Grammar/);
  assert.equal(text.includes('latest 5'), false);
  assert.match(text, /does not use a free lesson/);
  assert.match(text, /Reading, Listening, and Grammar/);
  assert.match(text, /Last 14 days/);
  assert.match(text, /Fill in the blanks/);
  assert.match(text, /Phrasal verbs/);
  assert.match(text, /Put in order/);
  assert.match(text, /B1, B2, and C1/);
  assert.match(text, /Beginner, Intermediate, or Advanced/);
  assert.match(text, /does not end after a set number of days/);
  assert.match(text, /does not stop at a set number of students/);
  assert.match(text, /\/pilot\?code=/);
  assert.match(text, /No card is taken/);
  assert.match(text, /does not start a payment/);
  assert.match(text, /Billing is not active/);
  assert.match(text, /does not charge you/);
  assert.match(text, /cannot see your saved lessons|cannot see their saved lessons|cannot see saved lessons/);
  assert.match(text, new RegExp(HELP_CONTACT.replace('.', '\\.')));
  assert.equal(text.includes('${'), false);
  const privacy = HELP_FAQ.find((item) => item.id === 'privacy');
  assert.ok(helpPlainText(JSON.stringify(privacy)).includes(HELP_CONTACT));
  assert.equal(text.includes('/admin/pilots'), false);
  assert.equal(text.toLowerCase().includes('pilot_admin'), false);
  assert.equal(text.includes('price_'), false);
  for (const plan of PUBLIC_PLANS) {
    assert.ok(text.includes(formatEuro(plan.amountCents)), plan.key);
  }
  assert.ok(text.includes(`${VAT_PERCENT}% VAT`));
  assert.equal(text.includes('what the site does today'), false);
  assert.equal(helpCopy('en').intro.includes('what the site does today'), false);
});

test('spanish help keeps the same outline and the English control names', () => {
  const en = helpCopy('en');
  const es = helpCopy('es');
  assert.equal(es.htmlLang, 'es');
  assert.deepEqual(es.steps.map((step) => step.id), en.steps.map((step) => step.id));
  assert.deepEqual(es.faq.map((item) => item.id), en.faq.map((item) => item.id));
  es.faq.forEach((item, index) => {
    assert.equal(item.blocks.length, en.faq[index].blocks.length);
    assert.ok(item.question.endsWith('?'));
    assert.ok(item.question.startsWith('¿'));
  });
  const text = helpVisibleText('es');
  for (const label of ['My academy', 'Student detail', 'Download PDF', 'Copy', 'New code', 'Saved lessons', 'My progress']) {
    assert.ok(text.includes(`«${label}»`), label);
  }
  assert.match(text, /\/join\?code=/);
  assert.match(text, /\/pilot\?code=/);
  assert.match(text, /No termina tras un número fijo de días/);
  assert.match(text, /no se detiene en un número fijo de alumnos/);
  assert.match(text, /No se pide tarjeta/);
  assert.match(text, /no inicia ningún pago/);
  assert.match(text, /La facturación no está activa/);
  assert.match(text, /no cobra nada/);
  assert.match(text, /B1, B2 y C1/);
  assert.match(text, /«Fill in the blanks»/);
  assert.match(text, /«Phrasal verbs»/);
  assert.match(text, /«Put in order»/);
  assert.match(text, /10 últimas lecciones de lectura y audio/);
  assert.match(text, /10 últimos conjuntos de gramática/);
  assert.match(text, /«All», «Reading», «Listening» y «Grammar»/);
  assert.equal(text.includes('5 últimas'), false);
  assert.match(text, /info@dailyenglishtest\.es/);
  assert.equal(text.includes('lo que el sitio hace hoy'), false);
  assert.equal(text.includes('/admin/pilots'), false);
  assert.equal(text.toLowerCase().includes('pilot_admin'), false);
  for (const plan of PUBLIC_PLANS) {
    assert.ok(text.includes(formatEuro(plan.amountCents)), plan.key);
  }
});

test('every academy step has a real screenshot in both languages', () => {
  const en = helpCopy('en');
  const es = helpCopy('es');
  assert.deepEqual(en.steps.map((step) => step.image), es.steps.map((step) => step.image));
  for (const step of en.steps) {
    assert.match(step.image, /^\/guide\/academy-[a-z]+\.webp$/);
    const file = new URL(`../public${step.image}`, import.meta.url);
    assert.equal(existsSync(file), true, step.image);
    const bytes = readFileSync(file);
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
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

test('help language follows ?lang= and otherwise a saved es choice', () => {
  assert.equal(helpLangFromSearch('?lang=es'), 'es');
  assert.equal(helpLangFromSearch('?lang=EN'), 'en');
  assert.equal(helpLangFromSearch('?lang=fr'), null);
  assert.equal(readHelpLang('?lang=es', 'en'), 'es');
  assert.equal(readHelpLang('?lang=en', 'es'), 'en');
  assert.equal(readHelpLang('', 'es'), 'es');
  assert.equal(readHelpLang('?lang=fr', 'es'), 'es');
  assert.equal(readHelpLang('', null), 'en');
  assert.equal(readHelpLang('', 'en'), 'en');
});

test('link markup keeps the label and the address', () => {
  const raw = `Email [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]].`;
  assert.equal(helpPlainText(raw), `Email ${HELP_CONTACT}.`);
  assert.deepEqual(helpParts(raw), [
    { kind: 'text', text: 'Email ' },
    { kind: 'link', label: HELP_CONTACT, href: `mailto:${HELP_CONTACT}` },
    { kind: 'text', text: '.' },
  ]);
});

test('every FAQ question is unique and has an answer', () => {
  const ids = HELP_FAQ.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const item of HELP_FAQ) {
    assert.ok(item.question.endsWith('?'));
    assert.ok(item.blocks.length > 0);
  }
});
