import { synthesizeNeuralMp3 } from '../azureSpeech.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';
import { resolveVhsAudioLine, vhsLineSsml, VHS_AUDIO_CACHE_CONTROL } from '../vhsTapeAudio.ts';

type HandlerEvent = {
  httpMethod?: string;
  queryStringParameters?: Record<string, string | undefined> | null;
  body?: string | null;
};

const memory = new Map<string, Uint8Array>();

function json(status: number, body: unknown) {
  return {
    statusCode: status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

function audioResponse(audio: Uint8Array) {
  return {
    statusCode: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'audio/mpeg',
      'Cache-Control': VHS_AUDIO_CACHE_CONTROL,
    },
    body: Buffer.from(audio).toString('base64'),
    isBase64Encoded: true,
  };
}

function requestIds(event: HandlerEvent): { tapeId: unknown; lineIndex: unknown } {
  const query = event.queryStringParameters ?? {};
  if (query.tapeId || query.lineIndex) {
    return { tapeId: query.tapeId, lineIndex: query.lineIndex };
  }
  try {
    const body = JSON.parse(event.body || '{}') as { tapeId?: unknown; lineIndex?: unknown; text?: unknown };
    if (body.text != null) return { tapeId: '', lineIndex: '' };
    return { tapeId: body.tapeId, lineIndex: body.lineIndex };
  } catch {
    return { tapeId: '', lineIndex: '' };
  }
}

/**
 * One curated Video Club line, spoken by the neural voice for that character.
 * Guests may call this. The catalog supplies the text; the request cannot.
 */
export const handler = async (event: HandlerEvent) => {
  if (event.httpMethod === 'OPTIONS') return json(200, { ok: true });
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST') {
    return json(405, { ok: false, message: 'Method not allowed' });
  }
  const ids = requestIds(event);
  const line = resolveVhsAudioLine(ids.tapeId, ids.lineIndex);
  if (!line) return json(404, { ok: false, message: 'That tape line is not available.' });

  const cached = memory.get(line.cacheKey);
  if (cached) return audioResponse(cached);

  const speech = vhsLineSsml(line);
  const env = runtimeEnv();
  const audio = await synthesizeNeuralMp3({
    key: readEnvValue(env, 'AZURE_SPEECH_KEY'),
    region: readEnvValue(env, 'AZURE_SPEECH_REGION'),
    ssml: speech.ssml,
    spokenCharacters: speech.spokenCharacters,
  });
  if (!audio.ok) {
    console.log(JSON.stringify({ vhsAudio: 'azure_failed', tapeId: line.tape.id, lineIndex: line.lineIndex, status: audio.status }));
    return json(502, { ok: false, message: 'The tape audio could not be prepared.' });
  }
  memory.set(line.cacheKey, audio.audio);
  return audioResponse(audio.audio);
};
