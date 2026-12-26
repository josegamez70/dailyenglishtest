import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterSavedLessons, savedLessonBadges } from '../savedLessonMeta.ts';
import { isAppReturnPath, returnPathAfterSignIn, signInReturnUrl, taskPackIdFromPath } from '../returnPath.ts';
import {
  buildMimeMessage,
  readSmtpSettings,
  secretMatches,
} from '../taskMail.ts';
import {
  DEFAULT_TASK_SETTINGS,
  groupTaskPacks,
  isoWeek,
  issuedPackCount,
  listeningNeedsStoredAudio,
  nextTaskStep,
  grammarExercisesForLevel,
  isMissingListeningTopicColumn,
  normalizeTaskSettings,
  shuffleResultLine,
  shuffleTaskChoices,
  taskGrammarRequest,
  taskPackIsComplete,
  taskPackProgress,
  taskPackStatusLine,
  taskVocabularyMode,
  vocabularyPracticeReady,
  topicsForTaskLevel,
  periodKey,
  settingsFromRow,
  settingsToRow,
  taskGenerationDecision,
  taskReminderMessage,
  TASK_DAY_LIMIT,
  unsubscribeResultHtml,
} from '../tasks.ts';

test('a daily pack changes at midnight in Spain, not at UTC midnight', () => {
  assert.equal(periodKey('daily', new Date('2026-11-10T22:30:00.000Z')), '2026-11-10');
  assert.equal(periodKey('daily', new Date('2026-11-10T23:30:00.000Z')), '2026-11-11');
  assert.equal(periodKey('daily', new Date('2026-11-11T12:00:00.000Z')), '2026-11-11');
});

test('a weekly pack uses the Madrid ISO week and starts on Monday', () => {
  assert.deepEqual(isoWeek(2026, 1, 1), { weekYear: 2026, week: 1 });
  assert.equal(periodKey('weekly', new Date('2025-12-31T12:00:00.000Z')), '2026-W01');
  const sundayNight = periodKey('weekly', new Date('2026-11-08T22:30:00.000Z'));
  const mondayMorning = periodKey('weekly', new Date('2026-11-08T23:30:00.000Z'));
  assert.equal(sundayNight, '2026-W45');
  assert.notEqual(mondayMorning, sundayNight);
  assert.equal(mondayMorning, periodKey('weekly', new Date('2026-11-09T12:00:00.000Z')));
});

test('task settings keep the lesson options the app already offers', () => {
  const settings = normalizeTaskSettings({
    ...DEFAULT_TASK_SETTINGS,
    enabled: true,
    frequency: 'weekly',
    level: 'advanced',
    topic: 'wildcard',
    wordCount: 60,
    questionCount: 8,
    readingFormat: 'dialogue',
    listeningFormat: 'text',
    grammarLevel: 'C1',
    grammarExercise: 'order',
    listeningTopic: 'travel',
    grammarTopic: '  travel  ',
    emailReminders: false,
  });
  assert.ok(settings);
  assert.equal(settings?.listeningTopic, 'travel');
  assert.equal(settings?.grammarTopic, '');
  assert.equal(settings?.emailReminders, false);
  assert.equal(normalizeTaskSettings({ ...DEFAULT_TASK_SETTINGS, wordCount: 90 }), null);
  assert.equal(normalizeTaskSettings({ ...DEFAULT_TASK_SETTINGS, topic: 'not-a-topic' }), null);
  const row = settingsToRow('user-1', settings ?? DEFAULT_TASK_SETTINGS);
  assert.equal(row.reading_format, 'dialogue');
  assert.equal(row.listening_topic, 'travel');
  assert.equal(row.grammar_topic, '');
  assert.equal(row.word_count, 60);
});

test('a saved custom grammar exercise falls back without dropping the other settings', () => {
  const settings = normalizeTaskSettings({
    ...DEFAULT_TASK_SETTINGS,
    enabled: true,
    level: 'advanced',
    topic: 'science',
    listeningTopic: 'hobbies',
    grammarLevel: 'C1',
    grammarExercise: 'custom',
    grammarTopic: 'relative pronouns',
  });
  assert.ok(settings);
  assert.equal(settings?.enabled, true);
  assert.equal(settings?.level, 'advanced');
  assert.equal(settings?.topic, 'science');
  assert.equal(settings?.listeningTopic, 'hobbies');
  assert.equal(settings?.grammarLevel, 'C1');
  assert.equal(settings?.grammarExercise, 'blanks');
  assert.equal(settings?.grammarTopic, '');
  assert.deepEqual(taskGrammarRequest(settings ?? DEFAULT_TASK_SETTINGS), {
    level: 'C1',
    exercise: 'blanks',
    topic: '',
  });
  const fromRow = settingsFromRow({
    enabled: true,
    frequency: 'daily',
    level: 'intermediate',
    topic: 'travel',
    word_count: 100,
    question_count: 5,
    reading_format: 'text',
    listening_format: 'dialogue',
    grammar_level: 'B2',
    grammar_exercise: 'custom',
    grammar_topic: 'my own topic',
  });
  assert.equal(fromRow.grammarExercise, 'blanks');
  assert.equal(fromRow.grammarTopic, '');
  assert.equal(fromRow.topic, 'travel');
  assert.equal(fromRow.listeningTopic, 'travel');
  assert.equal(fromRow.enabled, true);
});

test('shuffle picks a different reading topic, listening topic, and grammar exercise for the level', () => {
  const beginnerTopics = topicsForTaskLevel('beginner').map((topic) => topic.value);
  const advancedTopics = topicsForTaskLevel('advanced').map((topic) => topic.value);
  assert.deepEqual(beginnerTopics, advancedTopics);
  assert.equal(beginnerTopics.includes('wildcard'), false);
  assert.deepEqual(grammarExercisesForLevel('B1'), ['blanks', 'phrasal', 'order']);
  assert.equal(grammarExercisesForLevel('C1').includes('custom' as never), false);
  const shuffled = shuffleTaskChoices({
    level: 'beginner',
    grammarLevel: 'B1',
    topic: 'daily life',
    listeningTopic: 'travel',
    grammarExercise: 'blanks',
  }, () => 0);
  assert.equal(shuffled.topic, 'fantasy');
  assert.equal(shuffled.listeningTopic, 'daily life');
  assert.equal(shuffled.grammarExercise, 'phrasal');
  assert.equal(beginnerTopics.includes(shuffled.topic), true);
  assert.equal(beginnerTopics.includes(shuffled.listeningTopic), true);
  assert.equal(topicsForTaskLevel('B1').length, beginnerTopics.length);
  const cefr = shuffleTaskChoices({
    level: 'B1' as 'beginner',
    grammarLevel: 'B1',
    topic: 'daily life',
    listeningTopic: 'travel',
    grammarExercise: 'blanks',
  }, () => 0);
  assert.equal(cefr.topic, 'fantasy');
  assert.equal(shuffleResultLine({
    level: 'beginner',
    topic: cefr.topic,
    listeningTopic: cefr.listeningTopic,
    grammarExercise: cefr.grammarExercise,
  }), 'Shuffled: Fantasy · Daily Life · Phrasal verbs');
  assert.equal(isMissingListeningTopicColumn({ code: 'PGRST204', message: "Could not find the 'listening_topic' column" }), true);
  assert.equal(isMissingListeningTopicColumn({ message: 'permission denied' }), false);
  const sql = readFileSync(new URL('../supabase/migrations/20261120_task_listening_topic.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists listening_topic text/);
  assert.match(sql, /set listening_topic = topic/);
  const page = readFileSync(new URL('../components/TasksPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /id="task-reading-topic"/);
  assert.match(page, /id="task-listening-topic"/);
  assert.match(page, /id="task-shuffle"/);
  assert.match(page, /id="task-shuffle-result"/);
  assert.match(page, /shuffleResultLine/);
  assert.equal(page.includes('task-grammar-topic'), false);
  assert.equal(page.includes("'custom'"), false);
  const grammar = readFileSync(new URL('../components/GrammarPage.tsx', import.meta.url), 'utf8');
  assert.match(grammar, /id="grammar-topic"/);
  assert.match(grammar, /Any topic \(optional\)/);
});

test('a task pack is not stopped by the old lesson count', () => {
  assert.deepEqual(taskGenerationDecision('ok_unlimited'), { generate: true, consumeLessons: 0, reason: 'ok' });
  assert.deepEqual(taskGenerationDecision('ok_free'), { generate: true, consumeLessons: 0, reason: 'ok' });
  assert.deepEqual(taskGenerationDecision('free_limit'), { generate: true, consumeLessons: 0, reason: 'ok' });
  assert.deepEqual(taskGenerationDecision('pilot_expired'), { generate: false, consumeLessons: 0, reason: 'pilot_expired' });
});

test('a pack is ready only after reading, listening, and grammar exist', () => {
  const story = {
    story: 'Anna walks to the market every morning and buys fresh bread.',
    format: 'text',
    quiz: [],
  };
  assert.equal(nextTaskStep({ reading: null, listening: null, grammar: null }), 'reading-story');
  assert.equal(nextTaskStep({ reading: story, listening: null, grammar: null }), 'reading-quiz');
  assert.equal(nextTaskStep({
    reading: { ...story, quiz: [{ question: 'Where?' }] },
    listening: null,
    grammar: null,
  }), 'listening-story');
  assert.equal(nextTaskStep({
    reading: { ...story, quiz: [{ question: 'Where?' }] },
    listening: { ...story, format: 'dialogue', quiz: [{ question: 'When?' }] },
    grammar: null,
  }), 'listening-audio');
  assert.equal(nextTaskStep({
    reading: { ...story, quiz: [{ question: 'Where?' }] },
    listening: { ...story, quiz: [{ question: 'When?' }], bankId: '11111111-1111-4111-8111-111111111111' },
    grammar: null,
  }), 'grammar');
  assert.equal(nextTaskStep({
    reading: { ...story, quiz: [{ question: 'Where?' }] },
    listening: { ...story, quiz: [{ question: 'When?' }], audioPath: 'listening/' + 'ab'.repeat(32) + '.mp3' },
    grammar: null,
  }), 'grammar');
  assert.equal(listeningNeedsStoredAudio({ ...story, quiz: [{ question: 'When?' }], audioAttempted: true }), false);
  assert.equal(nextTaskStep({
    reading: { ...story, quiz: [{ question: 'Where?' }] },
    listening: { ...story, quiz: [{ question: 'When?' }] },
    grammar: { level: 'B1', exercise: 'blanks', items: [{ prompt: 'She _____.' }] },
  }), 'listening-audio');
  assert.equal(nextTaskStep({
    reading: { ...story, quiz: [{ question: 'Where?' }] },
    listening: { ...story, quiz: [{ question: 'When?' }], audioAttempted: true },
    grammar: { level: 'B1', exercise: 'blanks', items: [{ prompt: 'She _____.' }] },
  }), 'done');
  assert.equal(taskPackStatusLine(false, '11 November 2026').line, '11 November 2026. It is ready to complete.');
  assert.equal(taskPackStatusLine(true, '11 November 2026').heading, 'This pack is complete');
  assert.match(taskPackStatusLine(true, '11 November 2026').line, /finished this pack/);
});

test('task pack listening asks Azure for the mp3 instead of starting with browser speech', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../taskServer.ts', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../api/task-listening-audio.ts', import.meta.url), 'utf8');
  assert.match(app, /lessonTaskPackIdRef\.current = slot === 'listening' \? packId : null/);
  assert.match(app, /lessonAzureOnlyRef\.current = slot === 'listening'/);
  assert.match(app, /taskListeningAudio\(\{ packId: taskPackId, speed: speedRef\.current, slow: true \}\)/);
  assert.match(server, /step === 'listening-audio'/);
  assert.match(server, /storeTaskListeningAudio/);
  assert.match(api, /storeTaskListeningAudio/);
});

test('the reminder email links to the pack and to turn tasks off', () => {
  const mail = taskReminderMessage({
    baseUrl: 'https://dailyenglishtest.es/',
    token: 'abc123',
    frequency: 'daily',
    periodKey: '2026-11-11',
  });
  assert.match(mail.html, /href="https:\/\/dailyenglishtest\.es\/task-packs"/);
  assert.match(mail.html, /href="https:\/\/dailyenglishtest\.es\/daily-challenge"/);
  assert.match(mail.html, />Open Daily Challenge</);
  assert.ok(mail.html.indexOf('Your pack for today is waiting') < mail.html.indexOf('You can change your Task packs settings anytime'));
  assert.ok(mail.html.indexOf('You can change your Task packs settings anytime') < mail.html.indexOf('>Open Task packs<'));
  assert.ok(mail.html.indexOf('>Open Task packs<') < mail.html.indexOf("Today's Daily Challenge is also open"));
  assert.match(mail.html, /font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#475569;">You can change your Task packs settings anytime/);
  assert.ok(mail.html.indexOf("Today's Daily Challenge is also open") < mail.html.indexOf('>Open Daily Challenge<'));
  assert.ok(mail.html.indexOf('>Open Daily Challenge<') < mail.html.indexOf('turn tasks off'));
  assert.match(mail.html, /You can change your Task packs settings anytime on the <a href="https:\/\/dailyenglishtest\.es\/tasks">Tasks page<\/a>, such as your level, number of packs, topics, reading and listening formats, or email frequency\./);
  assert.match(mail.text, /You can change your Task packs settings anytime on the Tasks page, such as your level, number of packs, topics, reading and listening formats, or email frequency\. https:\/\/dailyenglishtest\.es\/tasks/);
  const buttonStyles = [...mail.html.matchAll(/style="([^"]*background:#1d4ed8[^"]*)"/g)].map((match) => match[1]);
  assert.equal(buttonStyles.length, 2);
  assert.equal(buttonStyles[0], buttonStyles[1]);
  assert.equal(mail.html.includes('font-weight:700;">Open Daily Challenge'), false);
  assert.match(mail.html, /Today's Daily Challenge is also open\. Choose B1, B2, or C1\. It has one reading, one listening, and one grammar part\. You get one scored attempt\. It renews at midnight in Madrid\. The clock starts when you choose the level and does not reset if you refresh\. Your percent, and a shorter time when percents tie, go on the scoreboard\./);
  assert.match(mail.text, /Today's Daily Challenge is also open\. Choose B1, B2, or C1\. It has one reading, one listening, and one grammar part\. You get one scored attempt\. It renews at midnight in Madrid\. The clock starts when you choose the level and does not reset if you refresh\. Your percent, and a shorter time when percents tie, go on the scoreboard\./);
  assert.match(mail.text, /Open Daily Challenge: https:\/\/dailyenglishtest\.es\/daily-challenge/);
  assert.ok(mail.text.indexOf('Your pack for today is waiting') < mail.text.indexOf('You can change your Task packs settings anytime'));
  assert.ok(mail.text.indexOf('You can change your Task packs settings anytime') < mail.text.indexOf('Open Task packs:'));
  assert.ok(mail.text.indexOf('Open Task packs:') < mail.text.indexOf("Today's Daily Challenge is also open"));
  assert.ok(mail.text.indexOf("Today's Daily Challenge is also open") < mail.text.indexOf('Open Daily Challenge:'));
  assert.ok(mail.text.indexOf('Open Daily Challenge:') < mail.text.toLowerCase().indexOf('turn tasks off'));
  assert.match(mail.html, />Open Task packs</);
  assert.equal(mail.html.includes('Open tasks'), false);
  assert.match(mail.html, /href="https:\/\/dailyenglishtest\.es\/task-packs"/);
  assert.equal(mail.html.includes('href="https://dailyenglishtest.es/tasks"'), true);
  assert.match(mail.text, /Open Task packs: https:\/\/dailyenglishtest\.es\/task-packs/);
  assert.equal(signInReturnUrl({ origin: 'https://dailyenglishtest.es', pathname: '/task-packs', search: '' }), 'https://dailyenglishtest.es/task-packs');
  assert.equal(returnPathAfterSignIn('/task-packs', '/'), '/task-packs');
  assert.equal(returnPathAfterSignIn('/task-packs', '/task-packs'), null);
  assert.equal(returnPathAfterSignIn('https://evil.example/task-packs', '/'), null);
  assert.match(mail.html, /https:\/\/dailyenglishtest\.es\/api\/tasks-unsubscribe\?token=abc123/);
  assert.match(mail.text, /turn tasks off/i);
  assert.equal(mail.html.includes('TASK_SMTP'), false);
  assert.equal(mail.html.includes('password'), false);
  assert.match(unsubscribeResultHtml('ok'), /Tasks are off/);
});

test('email is skipped when the mailbox settings are missing', () => {
  assert.equal(readSmtpSettings({}), null);
  assert.equal(readSmtpSettings({ TASK_SMTP_HOST: 'smtp.example.com', TASK_SMTP_USER: 'info@dailyenglishtest.es' }), null);
  const settings = readSmtpSettings({
    TASK_SMTP_HOST: 'smtp.buzondecorreo.com',
    TASK_SMTP_USER: 'info@dailyenglishtest.es',
    TASK_SMTP_PASSWORD: 'secret-value',
  });
  assert.equal(settings?.port, 465);
  assert.equal(settings?.from, 'info@dailyenglishtest.es');
  const mime = buildMimeMessage({
    from: 'info@dailyenglishtest.es',
    to: 'student@example.com',
    subject: 'Your English tasks are ready',
    html: '<p>Open</p>',
    text: 'Open',
  });
  assert.match(mime, /From: info@dailyenglishtest\.es/);
  assert.equal(mime.includes('secret-value'), false);
  assert.equal(secretMatches('nope', {}), false);
  assert.equal(secretMatches('right', { TASKS_JOB_SECRET: 'right' }), true);
  assert.equal(secretMatches('wrong', { TASKS_JOB_SECRET: 'right' }), false);
});

test('a daily schedule can issue 1, 2, or 3 packs, and a week stays at one', () => {
  assert.equal(issuedPackCount({ frequency: 'daily', packsPerDay: 1 }), 1);
  assert.equal(issuedPackCount({ frequency: 'daily', packsPerDay: 3 }), 3);
  assert.equal(issuedPackCount({ frequency: 'weekly', packsPerDay: 3 }), 1);
  const settings = settingsFromRow({ enabled: true, frequency: 'daily', level: 'beginner', topic: 'daily life', word_count: 100, question_count: 5, reading_format: 'text', listening_format: 'text', grammar_level: 'B1', grammar_exercise: 'blanks', grammar_topic: '' });
  assert.equal(settings.packsPerDay, 1);
  assert.equal(settingsToRow('user', { ...settings, packsPerDay: 2 }).packs_per_day, 2);
  const groups = groupTaskPacks([
    { createdAt: '2026-11-14T10:00:00.000Z', packSlot: 2 },
    { createdAt: '2026-11-14T09:00:00.000Z', packSlot: 1 },
    { createdAt: '2026-11-13T10:00:00.000Z', packSlot: 1 },
  ], new Date('2026-11-14T12:00:00.000Z'));
  assert.deepEqual(groups.map((group) => group.label), ['Today', 'Yesterday']);
  assert.deepEqual(groups[0].packs.map((pack) => pack.packSlot), [1, 2]);
  const many = taskReminderMessage({
    baseUrl: 'https://dailyenglishtest.es',
    token: 'abc123',
    frequency: 'daily',
    periodKey: '2026-11-14',
    packCount: 3,
  });
  assert.match(many.html, /Your 3 packs for today/);
  assert.equal(many.html.match(/Open Task packs/g)?.length, 1);
  assert.match(many.html, /href="https:\/\/dailyenglishtest\.es\/task-packs"/);
  assert.match(many.html, /You can change your Task packs settings anytime/);
  assert.match(many.text, /You can change your Task packs settings anytime on the Tasks page/);
  const sql = readFileSync(new URL('../supabase/migrations/20261119_task_packs_per_day.sql', import.meta.url), 'utf8');
  assert.match(sql, /packs_per_day integer not null default 1/);
  assert.match(sql, /packs_per_day in \(1, 2, 3\)/);
  assert.match(sql, /unique \(user_id, period_key, pack_slot\)/);
  assert.match(sql, /limit 5/);
  assert.match(sql, /Europe\/Madrid/);
  assert.equal(sql.toLowerCase().includes('delete from public.task_pack_exercises'), false);
});

test('task packs keep the newest 5 and exercises stay on the owner row', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261112_tasks.sql', import.meta.url), 'utf8');
  assert.equal(TASK_DAY_LIMIT, 5);
  assert.match(sql, /keep_latest_task_packs/);
  assert.match(sql, /limit 5/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /task_pack_exercises_own/);
  assert.match(sql, /task_packs_academy_read/);
  assert.match(sql, /auth\.uid\(\) = user_id/);
  assert.equal(sql.toLowerCase().includes('stripe'), false);
  assert.equal(sql.includes('create or replace function public.consume_lesson'), false);
  assert.equal(sql.includes('alter table public.saved_lessons'), false);
});

test('a task lesson keeps the Task badge inside the existing filters', () => {
  assert.deepEqual(savedLessonBadges({
    mode: 'reading',
    format: 'text',
    level: 'beginner',
    levelLabel: 'Beginner',
    task: true,
  }), [
    { kind: 'task', label: 'Task' },
    { kind: 'mode', label: 'Reading' },
    { kind: 'format', label: 'Text' },
    { kind: 'level', label: 'B1' },
  ]);
  const rows = [
    { id: 'task-reading', lesson: { mode: 'reading', task: true } },
    { id: 'plain', lesson: { mode: 'listening' } },
    { id: 'task-grammar', lesson: { mode: 'grammar', task: true, exercise: 'phrasal', level: 'B1' } },
  ];
  assert.deepEqual(filterSavedLessons(rows, 'reading').map((row) => row.id), ['task-reading']);
  assert.deepEqual(filterSavedLessons(rows, 'grammar').map((row) => row.id), ['task-grammar']);
  assert.deepEqual(filterSavedLessons(rows, 'all').map((row) => row.id), ['task-reading', 'plain', 'task-grammar']);
  assert.equal(savedLessonBadges(rows[2].lesson).some((badge) => badge.label === 'Task'), true);
});

test('my vocabulary is optional and does not hold a pack that cannot play it', () => {
  assert.equal(taskVocabularyMode('quiz'), 'quiz');
  assert.equal(taskVocabularyMode('custom'), '');
  const off = normalizeTaskSettings({ ...DEFAULT_TASK_SETTINGS, enabled: true });
  assert.equal(off?.vocabularyMode, '');
  const quiz = normalizeTaskSettings({ ...DEFAULT_TASK_SETTINGS, vocabularyMode: 'quiz' });
  assert.equal(quiz?.vocabularyMode, 'quiz');
  const words = [
    { meaning: 'one' },
    { meaning: 'two' },
    { meaning: '' },
  ];
  assert.equal(vocabularyPracticeReady('flashcards', words), true);
  assert.equal(vocabularyPracticeReady('flashcards', []), false);
  assert.equal(vocabularyPracticeReady('quiz', words), false);
  assert.equal(vocabularyPracticeReady('quiz', [{ meaning: 'a' }, { meaning: 'b' }, { meaning: 'c' }, { meaning: 'd' }]), true);
  const core = { readingDone: true, listeningDone: true, grammarDone: true, vocabularyDone: false };
  assert.equal(taskPackIsComplete({ ...core, vocabularyMode: '', vocabularyReady: false }), true);
  assert.equal(taskPackIsComplete({ ...core, vocabularyMode: 'quiz', vocabularyReady: false }), true);
  assert.equal(taskPackIsComplete({ ...core, vocabularyMode: 'quiz', vocabularyReady: true }), false);
  assert.equal(taskPackIsComplete({ ...core, vocabularyMode: 'flashcards', vocabularyReady: true, vocabularyDone: true }), true);
  assert.deepEqual(taskPackProgress({ ...core, vocabularyMode: '', vocabularyReady: false }), { done: 3, total: 3 });
  assert.deepEqual(taskPackProgress({ ...core, vocabularyMode: 'quiz', vocabularyReady: true }), { done: 3, total: 4 });
  const packId = '238b32a1-c266-48ae-8537-f961d2ae08d8';
  assert.equal(taskPackIdFromPath(`/task-packs/${packId}`), packId);
  assert.equal(taskPackIdFromPath('/task-packs'), null);
  assert.equal(isAppReturnPath(`/task-packs/${packId}`), true);
  assert.equal(returnPathAfterSignIn(`/task-packs/${packId}`, '/'), `/task-packs/${packId}`);
  const packsPage = readFileSync(new URL('../components/TasksPage.tsx', import.meta.url), 'utf8');
  assert.match(packsPage, /Pack \{item\.packSlot\}/);
  assert.match(packsPage, /label="Back"/);
  assert.match(packsPage, /Vocabulary builder/);
  assert.equal(packsPage.includes('My vocabulary'), false);
  const mail = taskReminderMessage({
    baseUrl: 'https://dailyenglishtest.es',
    token: 'abc',
    frequency: 'daily',
    periodKey: '2026-11-15',
    vocabularyMode: 'quiz',
  });
  assert.match(mail.text, /vocabulary quiz/);
  const plain = taskReminderMessage({
    baseUrl: 'https://dailyenglishtest.es',
    token: 'abc',
    frequency: 'daily',
    periodKey: '2026-11-15',
  });
  assert.equal(plain.text.includes('vocabulary'), false);
  const sql = readFileSync(new URL('../supabase/migrations/20261121_task_vocabulary.sql', import.meta.url), 'utf8');
  assert.match(sql, /vocabulary_mode text not null default ''/);
  assert.match(sql, /vocabulary_mode in \('', 'flashcards', 'quiz'\)/);
  assert.match(sql, /vocabulary_done boolean not null default false/);
});
