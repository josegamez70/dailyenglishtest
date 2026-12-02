import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { academyRegisterDecision, SELF_ACADEMY_SEATS } from '../academyRegister.ts';

const free = {
  userId: '11111111-1111-4111-8111-111111111111',
  plan: 'free',
  billingProvider: null,
  ownsAcademy: false,
  studentMembership: false,
};

test('only a free account that is not already in an academy can register', () => {
  assert.equal(academyRegisterDecision(free), 'ok');
  assert.equal(academyRegisterDecision({ ...free, plan: null }), 'ok');
  assert.equal(academyRegisterDecision({ ...free, userId: null }), 'auth_required');
  assert.equal(academyRegisterDecision({ ...free, plan: 'academy' }), 'already_academy');
  assert.equal(academyRegisterDecision({ ...free, ownsAcademy: true }), 'already_academy');
  assert.equal(academyRegisterDecision({ ...free, studentMembership: true }), 'student_linked');
  assert.equal(academyRegisterDecision({ ...free, plan: 'tester' }), 'not_allowed');
  assert.equal(academyRegisterDecision({ ...free, plan: 'pro' }), 'not_allowed');
  assert.equal(academyRegisterDecision({ ...free, billingProvider: 'stripe' }), 'not_allowed');
  assert.equal(academyRegisterDecision({ ...free, billingProvider: 'pilot' }), 'not_allowed');
  assert.equal(SELF_ACADEMY_SEATS, 20);
});

test('the academy entrance asks the server and does not set the plan in the browser', () => {
  const page = readFileSync(new URL('../components/AcademyEntryPage.tsx', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../api/register-academy.ts', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261212_academy_self_register.sql', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(page, /\/api\/register-academy/);
  assert.match(page, /Open my academy/);
  assert.equal(page.includes("plan: 'academy'"), false);
  assert.match(api, /academyRegisterDecision/);
  assert.match(api, /eq\('id', user\.id\)/);
  assert.equal(api.toLowerCase().includes('stripe'), false);
  assert.match(sql, /create or replace function public\.register_academy_account/);
  assert.equal(/update\s+public\.academy_members/i.test(sql), false);
  assert.equal(/delete\s+from/i.test(sql), false);
  assert.match(app, /AcademyEntryPage/);
  assert.match(app, /path === '\/academy-sign-in'/);
});
