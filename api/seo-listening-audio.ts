import { AZURE_VOICE_FEMALE, escapeSsml, synthesizeNeuralMp3 } from '../azureSpeech.ts';
import { seoPageBySlug } from '../data/seoPages.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

type HandlerEvent = {
  httpMethod?: string;
  queryStringParameters?: Record<string, string | undefined> | null;
  body?: string | null;
};

const memory = new Map<string, Uint8Array>();
const CACHE = 'public, max-age=31536000, immutable';

function json(status: number, body: unknown) {
  return {
    statusCode: status,
    headers: {
      'Access-Control-Allow-Origin': '*',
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
      'Cache-Control': CACHE,
    },
    body: Buffer.from(audio).toString('base64'),
    isBase64Encoded: true,
  };
}

function requestedSlug(event: HandlerEvent): string {
  const query = event.queryStringParameters?.slug;
  if (query) return query;
  try {
    const body = JSON.parse(event.body || '{}') as { slug?: unknown; text?: unknown };
    if (body.text != null) return '';
    return typeof body.slug === 'string' ? body.slug : '';
  } catch {
    return '';
  }
}

/** Guest-safe listening clip. The catalog supplies the words; the request only names the page. */
export const handler = async (event: HandlerEvent) => {
  if (event.httpMethod === 'OPTIONS') return json(200, { ok: true });
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST') return json(405, { ok: false });
  const slug = requestedSlug(event);
  const page = seoPageBySlug(slug);
  const transcript = page?.kind === 'listening' ? page.transcript?.replace(/\s+/g, ' ').trim() : '';
  if (!page || !transcript) return json(404, { ok: false, message: 'That listening page is not available.' });

  const cached = memory.get(page.slug);
  if (cached) return audioResponse(cached);

  const ssml = `<speak version="1.0" xml:lang="en-US" xmlns="http://www.w3.org/2001/10/synthesis"><voice name="${AZURE_VOICE_FEMALE}">${escapeSsml(transcript)}</voice></speak>`;
  const env = runtimeEnv();
  const audio = await synthesizeNeuralMp3({
    key: readEnvValue(env, 'AZURE_SPEECH_KEY'),
    region: readEnvValue(env, 'AZURE_SPEECH_REGION'),
    ssml,
    spokenCharacters: transcript.length,
  });
  if (!audio.ok) {
    console.log(JSON.stringify({ seoAudio: 'azure_failed', slug: page.slug, status: audio.status }));
    return json(502, { ok: false, message: 'The listening audio could not be prepared.' });
  }
  memory.set(page.slug, audio.audio);
  return audioResponse(audio.audio);
};
