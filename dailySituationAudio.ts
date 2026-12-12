import type { SupabaseClient } from '@supabase/supabase-js';
import { synthesizeNeuralMp3 } from './azureSpeech.ts';
import {
  DAILY_SITUATION_AUDIO_GAP_MS,
  DAILY_SITUATION_BUCKET,
  dailyAudioPath,
  dailySituationPublicUrl,
  situationClips,
  situationLineSsml,
} from './dailySituation.ts';
import { saveSituationClip, type StoredDailySituation } from './dailySituationStore.ts';
import { readEnvValue, type EnvMap } from './taskMail.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Record missing clips one at a time. A failed clip stays missing.
 * The page uses the browser voice only when that file is absent. The Azure key stays on the server.
 */
export async function recordDailySituationAudio(input: {
  admin: SupabaseClient;
  env: EnvMap;
  situation: StoredDailySituation;
  /** Stop after this many new clips so the run stays inside the background limit. */
  maxClips?: number;
}): Promise<{ recorded: number; missing: number; remaining: number }> {
  const scenario = input.situation.scenario;
  if (!scenario || input.situation.source !== 'generated') return { recorded: 0, missing: 0, remaining: 0 };
  const key = readEnvValue(input.env, 'AZURE_SPEECH_KEY');
  const region = readEnvValue(input.env, 'AZURE_SPEECH_REGION');
  const supabaseUrl = readEnvValue(input.env, 'SUPABASE_URL') || readEnvValue(input.env, 'VITE_SUPABASE_URL');
  if (!key || !region || !supabaseUrl) {
    const pending = situationClips(scenario).filter((clip) => !input.situation.clips[clip.key]).length;
    console.log(JSON.stringify({ dailySituation: 'audio_skipped', reason: 'no speech settings' }));
    return { recorded: 0, missing: pending, remaining: pending };
  }
  const pending = situationClips(scenario).filter((clip) => !input.situation.clips[clip.key]);
  const batch = pending.slice(0, input.maxClips ?? pending.length);
  let recorded = 0;
  let missing = 0;
  for (const clip of batch) {
    const path = dailyAudioPath(input.situation.day, input.situation.level, clip.key);
    const speech = situationLineSsml(clip.text, clip.voice);
    const started = Date.now();
    if (!path || !speech.spokenCharacters) {
      missing += 1;
      continue;
    }
    const audio = await synthesizeNeuralMp3({
      key,
      region,
      ssml: speech.ssml,
      spokenCharacters: speech.spokenCharacters,
    });
    if (!audio.ok) {
      missing += 1;
      console.log(JSON.stringify({ dailySituation: 'audio_clip', key: clip.key, ok: false, status: audio.status }));
    } else {
      const uploaded = await input.admin.storage.from(DAILY_SITUATION_BUCKET).upload(path, audio.audio, {
        contentType: 'audio/mpeg',
        upsert: true,
      });
      if (uploaded.error) {
        missing += 1;
        console.log(JSON.stringify({ dailySituation: 'audio_store', key: clip.key, ok: false }));
      } else {
        const url = dailySituationPublicUrl(supabaseUrl, path);
        await saveSituationClip(input.admin, input.situation, clip.key, url);
        recorded += 1;
      }
    }
    const wait = DAILY_SITUATION_AUDIO_GAP_MS - (Date.now() - started);
    if (wait > 0) await sleep(wait);
  }
  const remaining = situationClips(scenario).filter((clip) => !input.situation.clips[clip.key]).length;
  console.log(JSON.stringify({
    dailySituation: 'audio_done',
    day: input.situation.day,
    level: input.situation.level,
    recorded,
    missing,
    remaining,
  }));
  return { recorded, missing, remaining };
}
