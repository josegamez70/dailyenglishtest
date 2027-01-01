import { getSupabase } from './auth';
import type { UiLocale } from './locale';

/** Save the signup locale once. Existing rows stay null if the column is missing or already set. */
export async function saveSignupUiLocale(locale: UiLocale): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return;
  const current = await supabase.from('profiles').select('ui_locale').eq('id', userId).maybeSingle();
  if (current.error) return;
  const stored = current.data && typeof current.data === 'object' ? (current.data as { ui_locale?: unknown }).ui_locale : null;
  if (stored === 'es' || stored === 'it') return;
  await supabase.from('profiles').update({ ui_locale: locale }).eq('id', userId).is('ui_locale', null);
}
