import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildShareLink, decodeShare, formatShareTime, resolvePublishedShare, resultComparison, savedChallengePercent, savedSenderResult, senderResultLine, shareIdFromPath } from '../shareChallenge.ts';
import { shareLevelLabel, shareOpenGraph, sharePreviewHtml } from '../sharePreview.ts';

const lesson = {
  mode: 'reading',
  title: 'The corner shop',
  level: 'B1',
  format: 'text',
  story: 'Rosa bought bread.',
  dialogue: [],
  quiz: [{
    question: 'What did Rosa buy?',
    options: ['Bread', 'Milk'],
    correctAnswer: 'Bread',
    explanation: 'The story says bread.',
  }],
  grades: [{ correct: true, userAnswer: 'Bread', correctAnswer: 'Bread', prompt: 'What?', explanation: 'Because.' }],
  email: 'josegamez70+detest@gmail.com',
};

test('a share link carries the exercise, the score, and the @, and nothing private', () => {
  const share = buildShareLink('https://dailyenglishtest.es/', {
    mode: 'reading',
    title: 'The corner shop',
    handle: 'JmgamezBest',
    percent: 80,
    lesson,
  });
  assert.ok(share);
  assert.equal(share.line, 'I scored 80% — can you beat it? — @JmgamezBest');
  assert.match(share.url, /^https:\/\/dailyenglishtest\.es\/share#/);
  assert.equal(share.url.includes('gmail'), false);
  assert.equal(share.url.includes('userAnswer'), false);
  const card = decodeShare(share.url.split('#')[1]);
  assert.equal(card?.handle, '@JmgamezBest');
  assert.equal(card?.percent, 80);
  assert.equal(card?.lesson.story, 'Rosa bought bread.');
  assert.equal(JSON.stringify(card).includes('userAnswer'), false);
  assert.equal(JSON.stringify(card).includes('gmail'), false);
  assert.equal(savedChallengePercent(lesson), 100);
  assert.equal(savedChallengePercent({}), null);
  const quiet = buildShareLink('https://dailyenglishtest.es', {
    mode: 'reading',
    title: 'The corner shop',
    handle: 'student@example.com',
    percent: 80,
    lesson,
  });
  assert.equal(quiet?.line, 'I scored 80% — can you beat it?');
  const page = readFileSync(new URL('../components/SharePage.tsx', import.meta.url), 'utf8');
  assert.match(page, /without an account/);
  assert.match(page, /share-listening-audio/);
  assert.equal(page.includes('stays with the sender'), false);
  const listening = buildShareLink('https://dailyenglishtest.es', {
    mode: 'listening',
    title: 'The corner shop',
    handle: 'JmgamezBest',
    percent: 80,
    lesson: {
      ...lesson,
      savedLessonId: '11111111-1111-4111-8111-111111111111',
      bankId: '22222222-2222-4222-8222-222222222222',
      audioPath: `listening/${'a'.repeat(64)}.mp3`,
    },
  });
  const heard = decodeShare(listening?.url.split('#')[1] ?? '');
  assert.equal(heard?.lesson.savedLessonId, '11111111-1111-4111-8111-111111111111');
  assert.equal(heard?.lesson.bankId, '22222222-2222-4222-8222-222222222222');
  assert.equal(JSON.stringify(heard).includes('audioPath'), false);
  const api = readFileSync(new URL('../api/share-listening-audio.ts', import.meta.url), 'utf8');
  assert.match(api, /listeningAudioPathForRow/);
  assert.equal(api.includes('createSignedUrl'), false);
  assert.match(api, /isListeningAudioPath/);
  const menu = readFileSync(new URL('../components/ShareMenu.tsx', import.meta.url), 'utf8');
  assert.match(menu, /sheet\.whatsApp/);
  assert.match(menu, /sheet\.email/);
  const opens = readFileSync(new URL('../shareOpens.ts', import.meta.url), 'utf8');
  assert.match(opens, /wa\.me/);
  assert.match(opens, /mailto:/);
  assert.match(menu, /navigator\.share/);
  assert.match(menu, /Choose a username/);
  assert.match(menu, /claimUsername/);
  assert.equal(menu.includes('sendSmtpMail'), false);
  assert.match(menu, /publishShareLink/);
  assert.equal(shareIdFromPath('/s/11111111-1111-4111-8111-111111111111'), '11111111-1111-4111-8111-111111111111');
  assert.equal(shareIdFromPath('/s/k3mnpqr'), 'k3mnpqr');
  assert.equal(shareIdFromPath('/s/K3MNPQR'), 'k3mnpqr');
  assert.equal(shareIdFromPath('/s/0000000'), '');
  assert.equal(shareIdFromPath('/share'), '');
  assert.equal(share?.card.mode, 'reading');
  assert.deepEqual(resolvePublishedShare({
    line: share?.line ?? '',
    shortUrl: 'https://dailyenglishtest.es/s/k3mnpqr',
    fallbackUrl: share?.url,
  }), { line: share?.line, url: 'https://dailyenglishtest.es/s/k3mnpqr' });
  assert.equal(resolvePublishedShare({ line: 'Try', fallbackUrl: share?.url })?.url, share?.url);
  assert.equal(resolvePublishedShare({ line: 'Try' }), null);
  assert.equal(shareOpenGraph({
    title: 'Science',
    level: 'C1',
    handle: 'jmgamezBest',
    senderCorrect: 5,
    senderTotal: 5,
    senderSeconds: 61,
  }).title, 'Can you beat 5/5 in 1:01? – Science C1');
  assert.equal(shareOpenGraph({
    title: 'Culture & Food',
    level: 'intermediate',
    senderCorrect: 0,
    senderTotal: 5,
    senderSeconds: 0,
  }).title, 'Can you beat 0/5 in 0:00? – Culture & Food B2');
  assert.equal(shareLevelLabel('Beginner'), 'B1');
  assert.equal(shareLevelLabel('Advanced'), 'C1');
  assert.equal(shareLevelLabel('Upper intermediate'), 'Upper intermediate');
  const longTitle = shareOpenGraph({
    title: 'A very long exercise title that should not push the level off the end of the preview',
    level: 'B2',
    senderCorrect: 0,
    senderTotal: 5,
    senderSeconds: 0,
  }).title;
  assert.ok(longTitle.length <= 65);
  assert.match(longTitle, /… B2$/);
  const previewCard = sharePreviewHtml({
    pageUrl: 'https://dailyenglishtest.es/s/78az234',
    imageUrl: 'https://dailyenglishtest.es/og-image.png?v=2',
    title: 'Can you beat 0/5 in 0:00? – Culture & Food B2',
    description: '@DetestShare got 0/5 in 0:00 — can you beat it?',
  });
  assert.match(previewCard, /property="og:image" content="https:\/\/dailyenglishtest\.es\/og-image\.png\?v=2"/);
  assert.match(previewCard, /property="og:image:width" content="1200"/);
  assert.match(previewCard, /property="og:image:height" content="630"/);
  assert.match(previewCard, /name="twitter:card" content="summary_large_image"/);
  assert.match(previewCard, /name="twitter:image" content="https:\/\/dailyenglishtest\.es\/og-image\.png\?v=2"/);
  assert.equal(senderResultLine({ handle: '@DetestShare', correct: 4, total: 5, seconds: 92 }), '@DetestShare got 4/5 in 1:32 — can you beat it?');
  assert.equal(senderResultLine({ handle: '@DetestShare', correct: null, total: null, seconds: null }), 'Can you try this exercise? — @DetestShare');
  assert.equal(formatShareTime(92), '1:32');
  assert.equal(resultComparison({
    handle: '@DetestShare',
    yoursCorrect: 5,
    yoursTotal: 5,
    yoursSeconds: 130,
    senderCorrect: 4,
    senderTotal: 5,
    senderSeconds: 92,
  }), 'You got 5/5 in 2:10. @DetestShare got 4/5 in 1:32.');
  const timed = buildShareLink('https://dailyenglishtest.es', {
    mode: 'reading',
    title: 'The corner shop',
    handle: 'JmgamezBest',
    percent: 80,
    senderCorrect: 4,
    senderTotal: 5,
    senderSeconds: 92,
    lesson,
  });
  assert.equal(timed?.line, '@JmgamezBest got 4/5 in 1:32 — can you beat it?');
  assert.deepEqual(savedSenderResult({ shareResult: { correct: 5, total: 5, seconds: 104 } }), { correct: 5, total: 5, seconds: 104 });
  assert.equal(savedSenderResult({ quiz: [{ question: 'Q?' }] }), null);
  const finished = buildShareLink('https://dailyenglishtest.es', {
    mode: 'listening',
    title: 'Property buying',
    handle: 'jmgamezBest',
    percent: 100,
    senderCorrect: 5,
    senderTotal: 5,
    senderSeconds: 104,
    lesson,
  });
  assert.equal(finished?.line, '@jmgamezBest got 5/5 in 1:44 — can you beat it?');
  const appShare = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(appShare, /shareResultRef.current = finishedShare/);
  assert.match(appShare, /senderSeconds: scored \? scored.seconds : quizSecondsRef.current/);
  const sqlSender = readFileSync(new URL('../supabase/migrations/20261210_shared_sender_result.sql', import.meta.url), 'utf8');
  assert.match(sqlSender, /add column if not exists sender_correct integer/);
  assert.match(sqlSender, /add column if not exists sender_total integer/);
  assert.match(sqlSender, /add column if not exists sender_seconds integer/);
  assert.equal(sqlSender.toLowerCase().includes('update public.shared_exercises set'), false);
  const recipient = readFileSync(new URL('../components/SharePage.tsx', import.meta.url), 'utf8');
  assert.match(recipient, /saveTestResult/);
  assert.match(recipient, /recordScoredLesson/);
  assert.match(recipient, /Save lesson/);
  assert.match(recipient, /This score is not saved/);
  assert.equal(recipient.match(/<ShareCreateCta \/>/g)?.length, 1);
  assert.equal(recipient.includes('DET.es'), false);
  assert.ok(recipient.indexOf('You scored') < recipient.indexOf('<ShareCreateCta />'));
  assert.ok(recipient.indexOf('Your answer') < recipient.indexOf('<ShareCreateCta />'));
  assert.match(recipient, /share-option/);
  assert.match(recipient, /aria-pressed=\{picked \|\| chosen\}/);
  assert.match(recipient, /https:\/\/dailyenglishtest\.es/);
  assert.match(recipient, /Show transcript/);
  assert.match(recipient, /Listen again/);
  assert.match(recipient, /Transcript/);
  assert.match(recipient, /dark:bg-slate-700 dark:text-slate-50/);
  assert.match(recipient, /bg-green-100 text-slate-900/);
  assert.match(recipient, /bg-red-100 text-slate-900/);
  assert.doesNotMatch(recipient, /font-semibold disabled:opacity-50/);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /savedListeningAudio\(id, undefined, speedRef.current\)/);
  assert.match(app, /rememberListeningSave/);
  const store = readFileSync(new URL('../studyStore.ts', import.meta.url), 'utf8');
  assert.match(store, /\.select\('id'\)\.maybeSingle\(\)/);
  const sql = readFileSync(new URL('../supabase/migrations/20261209_shared_exercises.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public\.shared_exercises/);
  assert.match(sql, /sender_id uuid not null references auth\.users/);
  assert.match(sql, /create_shared_exercise/);
  assert.match(sql, /read_shared_exercise/);
  assert.equal(sql.includes('sender_id') && sql.includes("'sender_id'"), false);
  assert.equal(sql.toLowerCase().includes('update public.profiles'), false);
  assert.equal(sql.toLowerCase().includes('delete from'), false);
  const codes = readFileSync(new URL('../supabase/migrations/20261213_share_codes.sql', import.meta.url), 'utf8');
  assert.match(codes, /create table if not exists public\.share_codes/);
  assert.match(codes, /create_share_code/);
  assert.match(codes, /read_share_code/);
  assert.match(codes, /payload_hash/);
  assert.match(codes, /grant execute on function public\.read_share_code\(text\) to anon, authenticated, service_role/);
  assert.equal(codes.toLowerCase().includes('update public.shared_exercises'), false);
  assert.equal(codes.toLowerCase().includes('delete from'), false);
  const shareStoreSource = readFileSync(new URL('../shareStore.ts', import.meta.url), 'utf8');
  assert.match(shareStoreSource, /create_share_code/);
  assert.match(shareStoreSource, /read_share_code/);
  assert.match(shareStoreSource, /fallbackUrl: link.url/);
  const preview = readFileSync(new URL('../netlify/edge-functions/share-preview.ts', import.meta.url), 'utf8');
  assert.match(preview, /read_share_code/);
  assert.match(preview, /shareOpenGraph/);
  assert.match(preview, /sharePreviewHtml/);
  assert.match(preview, /read_shared_exercise/);
  assert.match(preview, /\/share/);
  assert.match(preview, /\/og-image\.png\?v=2/);
  const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(shell, /property="og:image" content="https:\/\/dailyenglishtest\.es\/og-image\.png\?v=2"/);
  assert.match(shell, /property="og:image:width" content="1200"/);
  assert.match(shell, /property="og:image:height" content="630"/);
  assert.match(shell, /name="twitter:image" content="https:\/\/dailyenglishtest\.es\/og-image\.png\?v=2"/);
});
