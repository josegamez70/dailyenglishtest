import { getSupabase } from './auth';
import { saveTaskSettings } from './taskStore';
import { defaultDailyTaskSettings, type TaskGrammarLevel } from './tasks';

export type FirstLevel = TaskGrammarLevel;

export type FirstLevelSave =
  | { ok: true; level: FirstLevel }
  | { ok: false; message: string };

function missingRpc(error: { message?: string; code?: string } | null): boolean {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return text.includes('does not exist') || text.includes('pgrst') || text.includes('42883') || text.includes('schema cache');
}

/** Save the first B1, B2, or C1 choice and turn on the default daily Task packs email. */
export async function completeFirstLevel(level: string): Promise<FirstLevelSave> {
  const picked = level.trim().toUpperCase();
  if (picked !== 'B1' && picked !== 'B2' && picked !== 'C1') {
    return { ok: false, message: 'Choose B1, B2, or C1.' };
  }
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Sign in to choose a level.' };
  const rpc = await supabase.rpc('complete_first_level', { p_level: picked });
  if (!rpc.error) {
    const saved = String(rpc.data ?? picked).toUpperCase();
    return { ok: true, level: saved === 'B1' || saved === 'C1' ? saved : 'B2' };
  }
  const message = `${rpc.error.code ?? ''} ${rpc.error.message ?? ''}`.toLowerCase();
  if (message.includes('level_format')) return { ok: false, message: 'Choose B1, B2, or C1.' };
  if (message.includes('level_signin')) return { ok: false, message: 'Sign in to choose a level.' };
  if (!missingRpc(rpc.error)) return { ok: false, message: 'Could not save that level. Try again.' };

  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return { ok: false, message: 'Sign in to choose a level.' };
  const profile = await supabase
    .from('profiles')
    .update({ default_level: picked, level_chosen: true })
    .eq('id', userId);
  if (profile.error) {
    const onlyLevel = await supabase.from('profiles').update({ default_level: picked }).eq('id', userId);
    if (onlyLevel.error) return { ok: false, message: 'Could not save that level. Try again.' };
  }
  const existing = await supabase.from('task_settings').select('user_id').eq('user_id', userId).maybeSingle();
  if (!existing.error && !existing.data) {
    await saveTaskSettings(userId, defaultDailyTaskSettings(picked));
  }
  return { ok: true, level: picked };
}
