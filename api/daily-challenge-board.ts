import { createClient } from '@supabase/supabase-js';
import { elapsedSeconds, publicChallengeAlias, todayMadrid, type ChallengeLevel } from '../dailyChallenge.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

type AttemptRow = {
  user_id: string;
  correct: number | null;
  total: number | null;
  started_at: string;
  submitted_at: string | null;
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function levelOf(value: string | null): ChallengeLevel | null {
  return value === 'B1' || value === 'B2' || value === 'C1' ? value : null;
}

export default async (req: Request) => {
  if (req.method === 'OPTIONS') return json(200, { ok: true });
  if (req.method !== 'GET') return json(405, { ok: false, message: 'Method not allowed' });
  const level = levelOf(new URL(req.url).searchParams.get('level'));
  if (!level) return json(400, { ok: false, message: 'Choose B1, B2, or C1.' });

  const env = runtimeEnv();
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return json(503, { ok: false, missing: true, rows: [] });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const day = todayMadrid();

  const attempts = await admin
    .from('daily_challenge_attempts')
    .select('user_id, correct, total, started_at, submitted_at')
    .eq('madrid_day', day)
    .eq('level', level)
    .not('submitted_at', 'is', null);
  if (attempts.error) return json(503, { ok: false, missing: true, rows: [] });

  const submitted = ((attempts.data ?? []) as AttemptRow[]).filter((row) => (
    row.submitted_at && Number(row.total) > 0 && Number(row.correct) >= 0
  ));
  if (submitted.length === 0) return json(200, { ok: true, missing: false, day, level, rows: [] });

  const ids = [...new Set(submitted.map((row) => row.user_id))];
  const [members, owners, profiles] = await Promise.all([
    admin.from('academy_members').select('user_id').in('user_id', ids),
    admin.from('academies').select('owner_id').in('owner_id', ids),
    admin.from('profiles').select('id, display_name, scoreboard_alias').in('id', ids),
  ]);
  if (members.error || owners.error || profiles.error) {
    return json(503, { ok: false, missing: true, rows: [] });
  }

  const academyIds = new Set<string>([
    ...((members.data ?? []) as { user_id?: string }[]).map((row) => String(row.user_id ?? '')),
    ...((owners.data ?? []) as { owner_id?: string }[]).map((row) => String(row.owner_id ?? '')),
  ]);
  const profileById = new Map(
    ((profiles.data ?? []) as { id?: string; display_name?: string | null; scoreboard_alias?: string | null }[])
      .map((row) => [String(row.id ?? ''), row]),
  );

  const rows = submitted.flatMap((attempt) => {
    if (academyIds.has(attempt.user_id)) return [];
    const profile = profileById.get(attempt.user_id);
    const alias = publicChallengeAlias({
      scoreboardAlias: profile?.scoreboard_alias,
      displayName: profile?.display_name,
      userId: attempt.user_id,
    });
    if (!alias || alias.includes('@')) return [];
    return [{
      alias,
      correct: Number(attempt.correct ?? 0),
      total: Number(attempt.total ?? 0),
      seconds: elapsedSeconds(attempt.started_at, attempt.submitted_at ?? attempt.started_at),
    }];
  });

  return json(200, { ok: true, missing: false, day, level, rows });
};

export const config = {
  path: '/api/daily-challenge-board',
};
