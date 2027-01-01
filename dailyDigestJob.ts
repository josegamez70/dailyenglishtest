import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  DIGEST_BLOCKS_ON,
  dailyDigestEnabled,
  dailyDigestMessage,
  digestBlocksAllOff,
  digestBlocksFromRow,
  digestPacksReady,
  digestPhase,
  digestAudienceId,
  digestScoreboardAlias,
  digestSendDecision,
  digestUnsubscribeSecret,
  digestUnsubscribeUrl,
  digestUseGenericPacks,
  digestUsersInAudience,
  packSummaries,
  placeAlt,
  placeTitle,
  rankDigestPracticeScoreboard,
  rankDigestScoreboard,
  sampleDailyDigest,
  signDigestToken,
  verifyDigestToken,
  DIGEST_INDIVIDUAL_AUDIENCE,
  type DailyDigestInput,
  type DigestBlocks,
  type DigestChallengePerson,
  type DigestPhase,
  type DigestPracticePerson,
  type DigestPracticeScoreboard,
  type DigestRecipient,
  type DigestScoreboard,
  type DigestSituation,
  type DigestVhs,
} from './dailyDigest.ts';
import type { ScoreAttempt } from './scoreboard.ts';
import { elapsedSeconds } from './dailyChallenge.ts';
import { fallbackDailyTape } from './dailyVhs.ts';
import { readDailyVhsTape } from './dailyVhsStore.ts';
import { readDailySituation } from './dailySituationStore.ts';
import { tapeCoverId } from './data/vhsTapes.ts';
import { bankUnavailable } from './exerciseBank.ts';
import { digestSchemaReady } from './dailyDigestReady.ts';
import {
  appBaseUrl,
  readEnvValue,
  readSmtpSettings,
  runtimeEnv,
  sendSmtpMail,
  type EnvMap,
} from './taskMail.ts';
import { issuedPackCount, madridDayKey, periodKey, settingsFromRow, shiftMadridDay } from './tasks.ts';

const BATCH_SIZE = 8;
const BATCH_PAUSE_MS = 400;
const PRACTICE_PAGE_SIZE = 1000;
const PRACTICE_HARD_CAP = 100000;

type DigestAudienceBoards = {
  scoreboard: DigestScoreboard;
  practiceScoreboard: DigestPracticeScoreboard | null;
};

type DigestShared = {
  vhs: DigestVhs | null;
  situations: DigestSituation[];
  boardsByAudience: Map<string, DigestAudienceBoards>;
  memberAcademyByUser: Map<string, string>;
  ownerAcademyByUser: Map<string, string>;
  scoreboardReady: boolean;
  missing: boolean;
};

export type DigestPlanRow = {
  userId: string;
  email: string;
  decision: 'send' | 'wait' | 'skip';
  genericPacks: boolean;
  reason?: string;
};

export type DailyDigestPlan = {
  enabled: boolean;
  phase: DigestPhase;
  day: string;
  yesterday: string;
  missing?: boolean;
  recipients: DigestPlanRow[];
  sampleHtml: string;
  sampleText: string;
  subject: string;
};

function digestSchemaMissing(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const message = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return bankUnavailable(error) || message.includes('42703') || message.includes('daily_digest');
}

function adminClient(env: EnvMap): SupabaseClient | null {
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function listAuthUsers(admin: SupabaseClient): Promise<User[]> {
  const users: User[] = [];
  for (let page = 1; page <= 50; page += 1) {
    const result = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const batch = result.data.users ?? [];
    users.push(...batch);
    if (batch.length < 200) break;
  }
  return users;
}

async function loadShared(admin: SupabaseClient, day: string, yesterday: string): Promise<DigestShared> {
  const [tape, b1, b2, c1, attempts, profiles, academies, members] = await Promise.all([
    readDailyVhsTape(admin, day),
    readDailySituation(admin, day, 'B1'),
    readDailySituation(admin, day, 'B2'),
    readDailySituation(admin, day, 'C1'),
    admin.from('daily_challenge_attempts').select('user_id, level, correct, total, started_at, submitted_at').eq('madrid_day', yesterday).not('submitted_at', 'is', null),
    admin.from('profiles').select('id, display_name, handle, scoreboard_alias'),
    admin.from('academies').select('id, owner_id'),
    admin.from('academy_members').select('academy_id, user_id'),
  ]);
  const storedTape = tape.tape ?? fallbackDailyTape(day);
  const vhs: DigestVhs = {
    title: storedTape.title,
    year: storedTape.year,
    genre: storedTape.genre,
    level: storedTape.level,
    coverId: tapeCoverId(storedTape.id, storedTape.coverId),
    imageAlt: storedTape.imageAlt || `VHS Video Club: ${storedTape.title}`,
    scene: storedTape.imageAlt || storedTape.place || storedTape.title,
    quizCount: storedTape.quiz.length || 4,
  };
  const situations: DigestSituation[] = [];
  for (const [level, loaded] of [['B1', b1], ['B2', b2], ['C1', c1]] as const) {
    const placeId = loaded.situation?.placeId ?? '';
    const title = loaded.situation?.scenario?.title || placeTitle(placeId);
    if (!title) continue;
    situations.push({
      level,
      title,
      placeId: placeId || 'hotel',
      imageAlt: placeAlt(placeId || 'hotel'),
    });
  }
  const profileById = new Map((profiles.data ?? []).map((row) => [String((row as { id?: unknown }).id), row as {
    display_name?: unknown;
    handle?: unknown;
    scoreboard_alias?: unknown;
  }]));
  const challenges: DigestChallengePerson[] = [];
  if (!attempts.error) {
    for (const row of attempts.data ?? []) {
      const record = row as { user_id?: unknown; level?: unknown; correct?: unknown; total?: unknown; started_at?: unknown; submitted_at?: unknown };
      const userId = String(record.user_id ?? '');
      const level = record.level === 'B1' || record.level === 'B2' || record.level === 'C1' ? record.level : null;
      if (!userId || !level) continue;
      const profile = profileById.get(userId);
      challenges.push({
        userId,
        alias: digestScoreboardAlias({
          handle: String(profile?.handle ?? ''),
          scoreboardAlias: String(profile?.scoreboard_alias ?? ''),
          displayName: String(profile?.display_name ?? ''),
          userId,
        }),
        level,
        correct: Number(record.correct ?? 0),
        total: Number(record.total ?? 0),
        seconds: elapsedSeconds(String(record.started_at ?? ''), String(record.submitted_at ?? '')),
      });
    }
  }
  const scoreboardReady = !academies.error && !members.error;
  if (!scoreboardReady) {
    console.error('daily digest scoreboard omitted', academies.error?.message || members.error?.message || 'audience_query_failed');
  }
  const memberAcademyByUser = new Map<string, string>();
  for (const row of members.data ?? []) {
    const record = row as { academy_id?: unknown; user_id?: unknown };
    const userId = String(record.user_id ?? '');
    const academyId = String(record.academy_id ?? '');
    if (userId && academyId && !memberAcademyByUser.has(userId)) memberAcademyByUser.set(userId, academyId);
  }
  const ownerAcademyByUser = new Map<string, string>();
  for (const row of academies.data ?? []) {
    const record = row as { id?: unknown; owner_id?: unknown };
    const academyId = String(record.id ?? '');
    const ownerId = String(record.owner_id ?? '');
    if (ownerId && academyId && !ownerAcademyByUser.has(ownerId)) ownerAcademyByUser.set(ownerId, academyId);
  }
  const audienceIds = new Set<string>([DIGEST_INDIVIDUAL_AUDIENCE]);
  for (const userId of [...profileById.keys(), ...memberAcademyByUser.keys(), ...ownerAcademyByUser.keys()]) {
    audienceIds.add(digestAudienceId(userId, memberAcademyByUser, ownerAcademyByUser));
  }
  for (const person of challenges) {
    audienceIds.add(digestAudienceId(person.userId, memberAcademyByUser, ownerAcademyByUser));
  }
  const practicePeople = await loadPracticePeople(admin, yesterday, profileById);
  const boardsByAudience = new Map<string, DigestAudienceBoards>();
  if (scoreboardReady) {
    const knownUsers = new Set([...profileById.keys(), ...challenges.map((person) => person.userId), ...(practicePeople ?? []).map((person) => person.userId)]);
    for (const audience of audienceIds) {
      const allowed = digestUsersInAudience(audience, knownUsers, memberAcademyByUser, ownerAcademyByUser);
      boardsByAudience.set(audience, {
        scoreboard: rankDigestScoreboard(challenges.filter((person) => allowed.has(person.userId))),
        practiceScoreboard: practicePeople
          ? rankDigestPracticeScoreboard(practicePeople.filter((person) => allowed.has(person.userId)), yesterday)
          : null,
      });
    }
  }
  return {
    vhs,
    situations,
    boardsByAudience,
    memberAcademyByUser,
    ownerAcademyByUser,
    scoreboardReady,
    missing: tape.missing || b1.missing || Boolean(profiles.error),
  };
}

function boardsFor(shared: DigestShared, userId?: string): DigestAudienceBoards {
  const audience = userId
    ? digestAudienceId(userId, shared.memberAcademyByUser, shared.ownerAcademyByUser)
    : DIGEST_INDIVIDUAL_AUDIENCE;
  return shared.boardsByAudience.get(audience) ?? {
    scoreboard: { B1: [], B2: [], C1: [] },
    practiceScoreboard: shared.scoreboardReady ? { B1: [], B2: [], C1: [] } : null,
  };
}

function utcWindowForMadridDay(day: string): { start: string; end: string } {
  const start = new Date(`${shiftMadridDay(day, -1)}T00:00:00.000Z`);
  const end = new Date(`${shiftMadridDay(day, 2)}T00:00:00.000Z`);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Query errors omit the practice section. They must not stop the digest. */
async function loadPracticePeople(
  admin: SupabaseClient,
  yesterday: string,
  profileById: Map<string, { display_name?: unknown; handle?: unknown; scoreboard_alias?: unknown }>,
): Promise<DigestPracticePerson[] | null> {
  try {
    const window = utcWindowForMadridDay(yesterday);
    const attemptsByUser = new Map<string, ScoreAttempt[]>();
    let loaded = 0;
    for (let from = 0; from < PRACTICE_HARD_CAP; from += PRACTICE_PAGE_SIZE) {
      const page = await admin
        .from('test_results')
        .select('id, user_id, mode, score, total, created_at, level')
        .in('mode', ['reading', 'listening', 'grammar'])
        .gte('created_at', window.start)
        .lt('created_at', window.end)
        .order('id', { ascending: true })
        .range(from, from + PRACTICE_PAGE_SIZE - 1);
      if (page.error) {
        console.error('daily digest practice scoreboard omitted', page.error.message || 'query_failed');
        return null;
      }
      const rows = page.data ?? [];
      loaded += rows.length;
      for (const row of rows) {
        const record = row as {
          user_id?: unknown;
          mode?: unknown;
          score?: unknown;
          total?: unknown;
          created_at?: unknown;
          level?: unknown;
        };
        const userId = String(record.user_id ?? '');
        const mode = record.mode === 'reading' || record.mode === 'listening' || record.mode === 'grammar' ? record.mode : null;
        const createdAt = String(record.created_at ?? '');
        if (!userId || !mode || !createdAt) continue;
        if (madridDayKey(new Date(createdAt)) !== yesterday) continue;
        const list = attemptsByUser.get(userId) ?? [];
        list.push({
          mode,
          score: Number(record.score ?? 0),
          total: Number(record.total ?? 0),
          createdAt,
          level: String(record.level ?? ''),
        });
        attemptsByUser.set(userId, list);
      }
      if (rows.length < PRACTICE_PAGE_SIZE) break;
      if (loaded >= PRACTICE_HARD_CAP) {
        console.error('daily digest practice scoreboard omitted: result cap', PRACTICE_HARD_CAP);
        return null;
      }
    }
    if (loaded >= PRACTICE_HARD_CAP) {
      console.error('daily digest practice scoreboard omitted: result cap', PRACTICE_HARD_CAP);
      return null;
    }
    return [...attemptsByUser.entries()].map(([userId, attempts]) => {
      const profile = profileById.get(userId);
      return {
        userId,
        alias: digestScoreboardAlias({
          handle: String(profile?.handle ?? ''),
          scoreboardAlias: String(profile?.scoreboard_alias ?? ''),
          displayName: String(profile?.display_name ?? ''),
          userId,
        }),
        attempts,
      };
    });
  } catch (error) {
    console.error('daily digest practice scoreboard omitted', error instanceof Error ? error.message : 'query_failed');
    return null;
  }
}

async function loadPeople(
  admin: SupabaseClient,
  day: string,
  now = new Date(),
  options: { allowMissingSchema?: boolean } = {},
): Promise<{ people: DigestRecipient[]; missing: boolean }> {
  const [users, settings, packs, exercises, sends, profilesWithOptOut] = await Promise.all([
    listAuthUsers(admin),
    admin.from('task_settings').select('*'),
    admin.from('task_packs').select('id, user_id, period_key, pack_slot, status, frequency'),
    admin.from('task_pack_exercises').select('pack_id, reading, listening, grammar'),
    admin.from('daily_digest_sends').select('user_id').eq('madrid_day', day),
    admin.from('profiles').select('id, daily_digest_opt_out, daily_digest_tasks, daily_digest_vhs, daily_digest_situations, daily_digest_scoreboard, ui_locale'),
  ]);
  // Block columns are optional. A missing block column must not stop the digest.
  const profilesAfterLocale = profilesWithOptOut.error
    ? await admin.from('profiles').select('id, daily_digest_opt_out, daily_digest_tasks, daily_digest_vhs, daily_digest_situations, daily_digest_scoreboard')
    : profilesWithOptOut;
  const profilesAfterBlocks = profilesAfterLocale.error
    ? await admin.from('profiles').select('id, daily_digest_opt_out')
    : profilesAfterLocale;
  const optOutMissing = digestSchemaMissing(profilesAfterBlocks.error);
  const sendsMissing = digestSchemaMissing(sends.error);
  const profiles = optOutMissing && options.allowMissingSchema
    ? await admin.from('profiles').select('id')
    : profilesAfterBlocks;
  if (settings.error || packs.error || profiles.error) return { people: [], missing: true };
  if (!options.allowMissingSchema && (sends.error || profilesAfterBlocks.error)) return { people: [], missing: true };
  const sent = new Set((sends.error ? [] : sends.data ?? []).map((row) => String((row as { user_id?: unknown }).user_id)));
  const settingsByUser = new Map((settings.data ?? []).map((row) => [String((row as { user_id?: unknown }).user_id), row as Record<string, unknown>]));
  const optOut = new Map((profiles.data ?? []).map((row) => [String((row as { id?: unknown }).id), (row as { daily_digest_opt_out?: unknown }).daily_digest_opt_out === true]));
  const localeByUser = new Map((profiles.data ?? []).map((row) => {
    const value = (row as { ui_locale?: unknown }).ui_locale;
    return [String((row as { id?: unknown }).id), value === 'it' || value === 'es' ? value : null] as const;
  }));
  const blocksByUser = new Map((profiles.data ?? []).map((row) => [String((row as { id?: unknown }).id), digestBlocksFromRow(row as {
    daily_digest_tasks?: unknown;
    daily_digest_vhs?: unknown;
    daily_digest_situations?: unknown;
    daily_digest_scoreboard?: unknown;
  })]));
  const exerciseByPack = new Map((exercises.data ?? []).map((row) => [String((row as { pack_id?: unknown }).pack_id), row as { reading?: unknown; listening?: unknown; grammar?: unknown }]));
  const packsByUser = new Map<string, DigestRecipient['packs']>();
  for (const row of packs.data ?? []) {
    const record = row as { id?: unknown; user_id?: unknown; period_key?: unknown; pack_slot?: unknown; status?: unknown; frequency?: unknown };
    const userId = String(record.user_id ?? '');
    const parsed = settingsFromRow(settingsByUser.get(userId) ?? null);
    const key = periodKey(parsed.frequency, now);
    if (String(record.period_key ?? '') !== key) continue;
    const exercise = exerciseByPack.get(String(record.id ?? ''));
    const list = packsByUser.get(userId) ?? [];
    list.push({
      slot: Number(record.pack_slot ?? 1),
      status: String(record.status ?? ''),
      reading: exercise?.reading,
      listening: exercise?.listening,
      grammar: exercise?.grammar,
    });
    packsByUser.set(userId, list);
  }
  const people: DigestRecipient[] = users.map((user) => {
    const row = settingsByUser.get(user.id);
    const parsed = row ? settingsFromRow(row) : null;
    return {
      userId: user.id,
      email: user.email ?? '',
      confirmed: Boolean(user.email_confirmed_at),
      emailReminders: parsed ? parsed.emailReminders : null,
      digestOptOut: optOut.get(user.id) === true,
      alreadySent: sent.has(user.id),
      tasksEnabled: parsed?.enabled === true,
      frequency: parsed?.frequency ?? 'daily',
      packsPerDay: parsed ? issuedPackCount(parsed) : 1,
      packs: packsByUser.get(user.id) ?? [],
      blocks: blocksByUser.get(user.id) ?? { ...DIGEST_BLOCKS_ON },
      uiLocale: localeByUser.get(user.id) ?? null,
    };
  });
  return { people, missing: Boolean((sends.error && !options.allowMissingSchema) || (sendsMissing && !options.allowMissingSchema)) };
}

function renderFor(input: {
  baseUrl: string;
  day: string;
  token: string;
  person?: DigestRecipient;
  genericPacks: boolean;
  blocks?: DigestBlocks;
  shared: DigestShared;
}): { subject: string; html: string; text: string } {
  const packs = input.genericPacks || !input.person ? null : packSummaries(input.person.packs);
  const boards = boardsFor(input.shared, input.person?.userId);
  const blocks = input.blocks ?? input.person?.blocks ?? DIGEST_BLOCKS_ON;
  const payload: DailyDigestInput = {
    baseUrl: input.baseUrl,
    day: input.day,
    unsubscribeToken: input.token,
    packs: packs && packs.length ? packs : null,
    genericPacks: input.genericPacks || !packs?.length,
    vhs: input.shared.vhs,
    situations: input.shared.situations,
    scoreboard: boards.scoreboard,
    practiceScoreboard: boards.practiceScoreboard,
    blocks: input.shared.scoreboardReady ? blocks : { ...blocks, scoreboard: false },
    uiLocale: input.person?.uiLocale === 'it' ? 'it' : null,
  };
  return dailyDigestMessage(payload);
}

export async function planDailyDigest(env: EnvMap = runtimeEnv(), now = new Date()): Promise<DailyDigestPlan> {
  const day = madridDayKey(now);
  const yesterday = shiftMadridDay(day, -1);
  const phase = digestPhase(now);
  const enabled = dailyDigestEnabled(env);
  const base = appBaseUrl(env) ?? 'https://dailyenglishtest.es';
  const sample = dailyDigestMessage(sampleDailyDigest(base));
  const admin = adminClient(env);
  if (!admin) {
    return { enabled, phase, day, yesterday, missing: true, recipients: [], sampleHtml: sample.html, sampleText: sample.text, subject: sample.subject };
  }
  const [people, shared] = await Promise.all([loadPeople(admin, day, now), loadShared(admin, day, yesterday)]);
  const secret = digestUnsubscribeSecret(env);
  const recipients = people.people.map((person) => {
    const decision = digestSendDecision({ person, phase });
    const genericPacks = digestUseGenericPacks(person, phase) || (decision === 'send' && !digestPacksReady(person));
    let reason: string | undefined;
    if (!person.confirmed) reason = 'unconfirmed';
    else if (person.emailReminders === false) reason = 'task-packs-email-off';
    else if (person.digestOptOut) reason = 'digest-opt-out';
    else if (digestBlocksAllOff(person.blocks)) reason = 'digest-blocks-off';
    else if (person.alreadySent) reason = 'already-sent';
    else if (decision === 'wait') reason = 'waiting-for-pack';
    else if (decision === 'skip') reason = phase;
    return { userId: person.userId, email: person.email, decision, genericPacks, reason };
  });
  const first = people.people.find((person) => digestSendDecision({ person, phase }) === 'send') ?? people.people[0];
  const token = first && secret ? signDigestToken(first.userId, secret) : 'preview';
  const rendered = first
    ? renderFor({ baseUrl: base, day, token, person: first, genericPacks: digestUseGenericPacks(first, phase), shared })
    : sample;
  return {
    enabled,
    phase,
    day,
    yesterday,
    missing: people.missing || shared.missing,
    recipients,
    sampleHtml: rendered.html,
    sampleText: rendered.text,
    subject: rendered.subject,
  };
}

export async function previewDailyDigest(input: {
  env?: EnvMap;
  userId?: string;
  email?: string;
  demo?: boolean;
  now?: Date;
  blocks?: DigestBlocks;
}): Promise<{ ok: boolean; html: string; text: string; subject: string; reason?: string }> {
  const env = input.env ?? runtimeEnv();
  const base = appBaseUrl(env) ?? 'https://dailyenglishtest.es';
  if (input.demo || (!input.userId && !input.email)) {
    const blocks = input.blocks ?? DIGEST_BLOCKS_ON;
    if (digestBlocksAllOff(blocks)) {
      return {
        ok: true,
        subject: 'Your English for today',
        html: '<!doctype html><html lang="en"><body style="font-family:Georgia,serif;padding:24px;background:#f1f5f9;color:#0f172a;"><p>All four blocks are off, so this recipient would not receive the daily email today.</p></body></html>',
        text: 'All four blocks are off, so this recipient would not receive the daily email today.',
        reason: 'digest-blocks-off',
      };
    }
    const sample = dailyDigestMessage({ ...sampleDailyDigest(base), blocks });
    return { ok: true, ...sample };
  }
  const admin = adminClient(env);
  if (!admin) {
    const sample = dailyDigestMessage(sampleDailyDigest(base));
    return { ok: true, ...sample, reason: 'demo' };
  }
  const now = input.now ?? new Date();
  const day = madridDayKey(now);
  const yesterday = shiftMadridDay(day, -1);
  const [people, shared] = await Promise.all([loadPeople(admin, day, now, { allowMissingSchema: true }), loadShared(admin, day, yesterday)]);
  const person = people.people.find((row) => row.userId === input.userId || row.email.toLowerCase() === String(input.email ?? '').trim().toLowerCase());
  if (!person) return { ok: false, html: '', text: '', subject: '', reason: 'not_found' };
  const secret = digestUnsubscribeSecret(env) || 'preview-secret';
  const rendered = renderFor({
    baseUrl: base,
    day,
    token: signDigestToken(person.userId, secret),
    person,
    genericPacks: !digestPacksReady(person),
    shared,
  });
  return { ok: true, ...rendered };
}

async function sendOne(input: {
  env: EnvMap;
  admin: SupabaseClient;
  person: DigestRecipient;
  day: string;
  shared: DigestShared;
  genericPacks: boolean;
  recordSend: boolean;
}): Promise<boolean> {
  const settings = readSmtpSettings(input.env);
  const base = appBaseUrl(input.env);
  const secret = digestUnsubscribeSecret(input.env);
  if (!settings || !base || !secret) return false;
  if (digestBlocksAllOff(input.person.blocks)) return false;
  const token = signDigestToken(input.person.userId, secret);
  const mail = renderFor({
    baseUrl: base,
    day: input.day,
    token,
    person: input.person,
    genericPacks: input.genericPacks,
    shared: input.shared,
  });
  if (input.recordSend) {
    const inserted = await input.admin.from('daily_digest_sends').insert({
      user_id: input.person.userId,
      madrid_day: input.day,
    });
    if (inserted.error) return false;
  }
  try {
    await sendSmtpMail(settings, {
      to: input.person.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: {
        'List-Unsubscribe': `<${digestUnsubscribeUrl(base, token)}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });
    return true;
  } catch (error) {
    console.error('daily digest email failed', error instanceof Error ? error.message : 'send_failed');
    if (input.recordSend) {
      await input.admin.from('daily_digest_sends').delete().eq('user_id', input.person.userId).eq('madrid_day', input.day);
    }
    return false;
  }
}

export async function deliverDailyDigest(env: EnvMap = runtimeEnv(), now = new Date()): Promise<DailyDigestPlan & { sent: number; waited: number }> {
  const plan = await planDailyDigest(env, now);
  if (!dailyDigestEnabled(env)) return { ...plan, enabled: false, sent: 0, waited: 0 };
  if (!(await digestSchemaReady(env))) {
    console.error('daily digest send skipped because the digest migration is not applied');
    return { ...plan, sent: 0, waited: 0, missing: true };
  }
  const admin = adminClient(env);
  if (!admin || plan.missing) return { ...plan, sent: 0, waited: plan.recipients.filter((row) => row.decision === 'wait').length };
  const day = plan.day;
  const yesterday = plan.yesterday;
  const [people, shared] = await Promise.all([loadPeople(admin, day, now), loadShared(admin, day, yesterday)]);
  const due = people.people.filter((person) => digestSendDecision({ person, phase: plan.phase }) === 'send');
  let sent = 0;
  for (let index = 0; index < due.length; index += 1) {
    const person = due[index];
    const ok = await sendOne({
      env,
      admin,
      person,
      day,
      shared,
      genericPacks: digestUseGenericPacks(person, plan.phase) || !digestPacksReady(person),
      recordSend: true,
    });
    if (ok) sent += 1;
    if ((index + 1) % BATCH_SIZE === 0 && index + 1 < due.length) await pause(BATCH_PAUSE_MS);
  }
  return { ...plan, sent, waited: people.people.filter((person) => digestSendDecision({ person, phase: plan.phase }) === 'wait').length };
}

/** One real message. Works while DAILY_DIGEST_ENABLED is off. Does not write the daily send log. */
export async function sendDailyDigestTest(input: {
  env?: EnvMap;
  userId?: string;
  email?: string;
  now?: Date;
}): Promise<{ ok: boolean; sent: boolean; reason?: string; to?: string }> {
  const env = input.env ?? runtimeEnv();
  const admin = adminClient(env);
  if (!admin) return { ok: false, sent: false, reason: 'not_configured' };
  const now = input.now ?? new Date();
  const day = madridDayKey(now);
  const yesterday = shiftMadridDay(day, -1);
  const [people, shared] = await Promise.all([loadPeople(admin, day, now, { allowMissingSchema: true }), loadShared(admin, day, yesterday)]);
  const wantedEmail = String(input.email ?? '').trim().toLowerCase();
  const person = people.people.find((row) => row.userId === input.userId || (wantedEmail && row.email.toLowerCase() === wantedEmail));
  const to = person?.email || wantedEmail;
  if (!to.includes('@')) return { ok: false, sent: false, reason: 'not_found' };
  const target: DigestRecipient = person ?? {
    userId: input.userId || '00000000-0000-4000-8000-000000000000',
    email: to,
    confirmed: true,
    emailReminders: true,
    digestOptOut: false,
    alreadySent: false,
    tasksEnabled: false,
    frequency: 'daily',
    packsPerDay: 1,
    packs: [],
    blocks: { ...DIGEST_BLOCKS_ON },
  };
  if (digestBlocksAllOff(target.blocks)) return { ok: true, sent: false, to, reason: 'digest-blocks-off' };
  const sent = await sendOne({
    env,
    admin,
    person: target,
    day,
    shared,
    genericPacks: person ? !digestPacksReady(person) : true,
    recordSend: false,
  });
  return { ok: sent, sent, to, reason: sent ? undefined : 'send_failed' };
}

export async function optOutDailyDigest(token: string, env: EnvMap = runtimeEnv()): Promise<'ok' | 'invalid' | 'unavailable'> {
  const secret = digestUnsubscribeSecret(env);
  const userId = verifyDigestToken(token, secret);
  if (!userId) return 'invalid';
  const admin = adminClient(env);
  if (!admin) return 'unavailable';
  const updated = await admin.from('profiles').update({ daily_digest_opt_out: true }).eq('id', userId);
  if (updated.error) return 'unavailable';
  return 'ok';
}

export { dailyDigestEnabled, digestPhase };
