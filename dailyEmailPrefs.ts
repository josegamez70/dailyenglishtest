import { getSupabase } from './auth';
import { isMissingColumn, isMissingTable } from './studyStore';
import { DIGEST_BLOCKS_ON, digestBlocksFromRow, type DigestBlocks } from './dailyDigestBlocks';

export type DailyEmailPrefs = {
  receive: boolean;
  blocks: DigestBlocks;
  taskPackEmailsOff: boolean;
  missing: boolean;
  blocksReady: boolean;
  optOutReady: boolean;
};

const BLOCK_COLUMNS = 'daily_digest_opt_out, daily_digest_tasks, daily_digest_vhs, daily_digest_situations, daily_digest_scoreboard';

function missingDigestColumn(error: { code?: string; message?: string } | null): boolean {
  return isMissingTable(error) || isMissingColumn(error, 'daily_digest_opt_out') || isMissingColumn(error, 'daily_digest_tasks');
}

export async function loadDailyEmailPrefs(userId: string): Promise<DailyEmailPrefs> {
  const fallback: DailyEmailPrefs = {
    receive: true,
    blocks: { ...DIGEST_BLOCKS_ON },
    taskPackEmailsOff: false,
    missing: false,
    blocksReady: true,
    optOutReady: true,
  };
  const supabase = getSupabase();
  if (!supabase || !userId) return fallback;
  const full = await supabase.from('profiles').select(BLOCK_COLUMNS).eq('id', userId).maybeSingle();
  let receive = true;
  let blocks = { ...DIGEST_BLOCKS_ON };
  let missing = false;
  let blocksReady = true;
  let optOutReady = true;
  if (!full.error && full.data) {
    const row = full.data as Record<string, unknown>;
    receive = row.daily_digest_opt_out !== true;
    blocks = digestBlocksFromRow(row);
  } else if (missingDigestColumn(full.error)) {
    missing = true;
    blocksReady = false;
    const optOut = await supabase.from('profiles').select('daily_digest_opt_out').eq('id', userId).maybeSingle();
    if (!optOut.error && optOut.data) {
      receive = (optOut.data as { daily_digest_opt_out?: unknown }).daily_digest_opt_out !== true;
    } else {
      optOutReady = false;
    }
  } else {
    return { ...fallback, missing: true, blocksReady: false, optOutReady: false };
  }
  const settings = await supabase.from('task_settings').select('email_reminders').eq('user_id', userId).maybeSingle();
  const taskPackEmailsOff = !settings.error && (settings.data as { email_reminders?: unknown } | null)?.email_reminders === false;
  return { receive, blocks, taskPackEmailsOff, missing, blocksReady, optOutReady };
}

export async function saveDailyEmailPrefs(userId: string, patch: {
  daily_digest_opt_out?: boolean;
  daily_digest_tasks?: boolean;
  daily_digest_vhs?: boolean;
  daily_digest_situations?: boolean;
  daily_digest_scoreboard?: boolean;
}): Promise<{ ok: boolean; missing?: boolean }> {
  const supabase = getSupabase();
  if (!supabase || !userId) return { ok: false };
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (!error) return { ok: true };
  return { ok: false, missing: missingDigestColumn(error) };
}
