import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  defaultDailyTaskSettings,
  registrationCefr,
  shuffleTaskChoices,
  taskReminderMessage,
} from '../tasks.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('a blank first level falls back to B2, and saved B1 or C1 stay', () => {
  assert.equal(registrationCefr(''), 'B2');
  assert.equal(registrationCefr(null), 'B2');
  assert.equal(registrationCefr('nope'), 'B2');
  assert.equal(registrationCefr('B1'), 'B1');
  assert.equal(registrationCefr('b2'), 'B2');
  assert.equal(registrationCefr('C1'), 'C1');
  assert.equal(registrationCefr('A2'), 'B1');
  assert.equal(registrationCefr('C2'), 'C1');
});

test('the default daily Task packs email uses 1 pack, shuffle, reading text, and listening dialogue', () => {
  const settings = defaultDailyTaskSettings('C1', () => 0);
  assert.equal(settings.enabled, true);
  assert.equal(settings.emailReminders, true);
  assert.equal(settings.frequency, 'daily');
  assert.equal(settings.packsPerDay, 1);
  assert.equal(settings.level, 'advanced');
  assert.equal(settings.grammarLevel, 'C1');
  assert.equal(settings.readingFormat, 'text');
  assert.equal(settings.listeningFormat, 'dialogue');
  assert.equal(settings.vocabularyMode, '');
  const shuffled = shuffleTaskChoices({
    level: 'advanced',
    grammarLevel: 'C1',
    topic: 'daily life',
    listeningTopic: 'daily life',
    grammarExercise: 'blanks',
  }, () => 0);
  assert.equal(settings.topic, shuffled.topic);
  assert.equal(settings.listeningTopic, shuffled.listeningTopic);
  assert.equal(settings.grammarExercise, shuffled.grammarExercise);
  assert.notEqual(settings.topic, 'wildcard');
  const fallback = defaultDailyTaskSettings('', () => 0.99);
  assert.equal(fallback.level, 'intermediate');
  assert.equal(fallback.grammarLevel, 'B2');
});

test('first sign-in asks for a username, then a level, and does not skip the daily challenge return', () => {
  const app = read('../App.tsx');
  const gate = read('../components/LevelGate.tsx');
  const auth = read('../auth.ts');
  const save = read('../firstLevel.ts');
  assert.match(app, /UsernameGate/);
  assert.match(app, /LevelGate/);
  assert.ok(app.indexOf('UsernameGate') < app.indexOf('LevelGate'));
  assert.match(app, /if \(!account\.handle\)/);
  assert.match(app, /if \(!account\.levelChosen\)/);
  assert.match(app, /if \(!account\.signedIn\) return signedOutPage;/);
  assert.match(app, /routePath === '\/daily-challenge'/);
  assert.match(app, /routePath === '\/videoclub'/);
  assert.match(read('../firstContactCopy.ts'), /Elige tu nivel de inglés/);
  assert.match(gate, /B1/);
  assert.match(gate, /B2/);
  assert.match(gate, /C1/);
  assert.match(read('../firstContactCopy.ts'), /Guardar nivel/);
  assert.match(gate, /OnboardingBrand/);
  assert.match(read('../components/OnboardingBrand.tsx'), /logo-det-512\.webp/);
  assert.match(read('../firstContactCopy.ts'), /Your English for today/);
  assert.match(read('../firstContactCopy.ts'), /08:00/);
  assert.match(read('../firstContactCopy.ts'), /Daily email/);
  assert.equal(gate.includes('turn the daily email off on Tasks'), false);
  assert.match(auth, /level_chosen/);
  assert.match(auth, /setLevelChosen\(data\.level_chosen === true\)/);
  assert.match(save, /complete_first_level/);
  assert.match(save, /defaultDailyTaskSettings/);
  assert.equal(save.includes('enabled: false'), false);
});

test('the backfill migration enrolls missing schedules and leaves existing ones alone', () => {
  const sql = read('../supabase/migrations/20261226_first_level_daily_tasks.sql');
  assert.match(sql, /A site deploy does not apply this/);
  assert.match(sql, /add column if not exists level_chosen boolean/);
  assert.match(sql, /level_chosen = true/);
  assert.match(sql, /set default_level = 'B2'/);
  assert.match(sql, /complete_first_level/);
  assert.match(sql, /reading_format/);
  assert.match(sql, /'text'/);
  assert.match(sql, /'dialogue'/);
  assert.match(sql, /packs_per_day/);
  assert.match(sql, /email_reminders/);
  assert.match(sql, /on conflict \(user_id\) do nothing/);
  assert.match(sql, /not exists \(\s*select 1 from public\.task_settings t where t\.user_id = u\.id\s*\)/);
  assert.match(sql, /u\.email_confirmed_at is not null/);
  assert.match(sql, /lower\(btrim\(u\.email\)\) not like '%@example\.com'/);
  assert.match(sql, /enabled row: leave that custom schedule as it is/);
  assert.match(sql, /disabled or unsubscribed row: leave it off/);
  assert.match(sql, /Academy owners and academy students are included/);
  assert.equal(sql.toLowerCase().includes('update public.task_settings'), false);
  assert.equal(sql.toLowerCase().includes('delete from public.task_settings'), false);
  assert.match(sql, /if already then/);
  assert.match(sql, /grant execute on function public\.complete_first_level\(text\) to authenticated/);
  assert.match(sql, /revoke all on function public\.complete_first_level\(text\) from public, anon/);
});

test('the daily Task packs email still reminds the learner about the Daily Challenge', () => {
  const mail = taskReminderMessage({
    baseUrl: 'https://dailyenglishtest.es',
    token: 'abc123',
    frequency: 'daily',
    periodKey: '2026-12-26',
  });
  assert.match(mail.html, /Today's Daily Challenge is also open/);
  assert.match(mail.html, /href="https:\/\/dailyenglishtest\.es\/daily-challenge"/);
  assert.match(mail.html, />Open Daily Challenge</);
  assert.match(mail.text, /Today's Daily Challenge is also open/);
  assert.match(mail.text, /Open Daily Challenge: https:\/\/dailyenglishtest\.es\/daily-challenge/);
  assert.ok(mail.html.indexOf('You can change your Task packs settings anytime') < mail.html.indexOf('>Open Task packs<'));
  assert.ok(mail.html.indexOf('>Open Task packs<') < mail.html.indexOf("Today's Daily Challenge is also open"));
  assert.ok(mail.text.indexOf('You can change your Task packs settings anytime') < mail.text.indexOf('Open Task packs:'));
  assert.ok(mail.text.indexOf('Open Task packs:') < mail.text.indexOf("Today's Daily Challenge is also open"));
  assert.match(mail.html, /You can change your Task packs settings anytime on the <a href="https:\/\/dailyenglishtest\.es\/tasks">Tasks page<\/a>/);
  assert.match(mail.text, /You can change your Task packs settings anytime on the Tasks page/);
});
