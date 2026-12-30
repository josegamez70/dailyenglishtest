import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { dailyDigestEnabled } from './dailyDigest.ts';
import { readEnvValue, runtimeEnv, type EnvMap } from './taskMail.ts';

function adminClient(env: EnvMap): SupabaseClient | null {
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function digestSchemaReady(env: EnvMap = runtimeEnv()): Promise<boolean> {
  const admin = adminClient(env);
  if (!admin) return false;
  const [sends, profiles] = await Promise.all([
    admin.from('daily_digest_sends').select('user_id').limit(1),
    admin.from('profiles').select('daily_digest_opt_out').limit(1),
  ]);
  return !sends.error && !profiles.error;
}

/** Old Task packs and scoreboard emails stop only when the digest flag is on and the migration is applied. */
export async function digestReplacesOldEmails(env: EnvMap = runtimeEnv()): Promise<boolean> {
  if (!dailyDigestEnabled(env)) return false;
  const ready = await digestSchemaReady(env);
  if (!ready) {
    console.error('daily digest is enabled but daily_digest_sends or profiles.daily_digest_opt_out is missing; keeping the old emails');
  }
  return ready;
}
