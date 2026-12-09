import { getSupabase } from './auth';
import { isMissingTable } from './studyStore';

export async function saveSituationCompletion(input: {
  scenarioId: string;
  endingId: string;
  percent: number;
  missionAchieved: boolean;
}): Promise<{ ok: boolean; missing: boolean }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, missing: true };
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) return { ok: false, missing: false };
  const saved = await supabase.from('situation_completions').insert({
    user_id: userId,
    scenario_id: input.scenarioId,
    ending_id: input.endingId,
    percent: input.percent,
    mission_achieved: input.missionAchieved,
  });
  if (saved.error && isMissingTable(saved.error)) return { ok: false, missing: true };
  if (saved.error) return { ok: false, missing: false };
  return { ok: true, missing: false };
}
