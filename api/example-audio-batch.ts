import { createClient } from '@supabase/supabase-js';
import { synthesizeNeuralMp3 } from '../azureSpeech.ts';
import { situationLineSsml } from '../dailySituation.ts';
import { freshExampleClips } from '../situations/examplePack.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

const GAP_MS = 250;

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

/**
 * Preview-only. Records a slice of the new example clips into storage so they
 * can be copied into the repo. Production never runs this.
 */
export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { ok: false });
  const host = new URL(req.url).host;
  const env = runtimeEnv();
  const context = readEnvValue(env, 'CONTEXT');
  if (context === 'production' || host === 'dailyenglishtest.netlify.app' || !host.endsWith('.netlify.app')) {
    return json(404, { ok: false });
  }
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  const speechKey = readEnvValue(env, 'AZURE_SPEECH_KEY');
  const region = readEnvValue(env, 'AZURE_SPEECH_REGION');
  if (!token || !url || !key || !speechKey || !region) return json(401, { ok: false });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const user = await admin.auth.getUser(token);
  if (user.error || !user.data.user) return json(401, { ok: false });
  const body = await req.json().catch(() => ({})) as { offset?: number; limit?: number };
  const clips = freshExampleClips();
  const offset = Math.max(0, Number(body.offset) || 0);
  const limit = Math.min(20, Math.max(1, Number(body.limit) || 20));
  const slice = clips.slice(offset, offset + limit);
  let characters = 0;
  const saved: string[] = [];
  for (const clip of slice) {
    const speech = situationLineSsml(clip.text, clip.voice);
    const audio = await synthesizeNeuralMp3({
      key: speechKey,
      region,
      ssml: speech.ssml,
      spokenCharacters: speech.spokenCharacters,
      maxAttempts: 2,
    });
    if (!audio.ok) return json(200, { ok: false, offset, total: clips.length, saved, status: audio.status });
    const path = `example-build/${clip.folder}/${clip.key}.mp3`;
    const uploaded = await admin.storage.from('daily-situations').upload(path, audio.audio, {
      contentType: 'audio/mpeg',
      upsert: true,
    });
    if (uploaded.error) return json(200, { ok: false, offset, total: clips.length, saved, status: 500 });
    characters += speech.spokenCharacters;
    saved.push(path);
    await new Promise((resolve) => setTimeout(resolve, GAP_MS));
  }
  return json(200, {
    ok: true,
    total: clips.length,
    next: offset + slice.length,
    characters,
    saved,
  });
};
