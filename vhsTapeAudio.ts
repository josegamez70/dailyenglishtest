import { tapeById, type VhsTape, type VhsTurn } from './data/vhsTapes.ts';
import { AZURE_VOICE_FEMALE, AZURE_VOICE_MALE, escapeSsml } from './azureSpeech.ts';

export const VHS_AUDIO_CACHE_CONTROL = 'public, max-age=31536000, immutable';

export type VhsAudioRequest = {
  tapeId: string;
  lineIndex: number;
};

export type VhsAudioLine = {
  tape: VhsTape;
  turn: VhsTurn;
  lineIndex: number;
  voice: string;
  cacheKey: string;
};

const TAPE_ID = /^[a-z0-9-]{1,48}$/;

export function parseVhsAudioRequest(tapeId: unknown, lineIndex: unknown): VhsAudioRequest | null {
  if (typeof tapeId !== 'string' || !TAPE_ID.test(tapeId)) return null;
  const index = typeof lineIndex === 'number' ? lineIndex : Number(lineIndex);
  if (!Number.isInteger(index) || index < 0 || index > 20) return null;
  return { tapeId, lineIndex: index };
}

/** Voice follows the curated character gender. The request cannot choose the spoken text. */
export function vhsVoiceForTurn(turn: Pick<VhsTurn, 'gender'>): string {
  return turn.gender === 'male' ? AZURE_VOICE_MALE : AZURE_VOICE_FEMALE;
}

export function resolveVhsAudioLine(tapeId: unknown, lineIndex: unknown, tape?: VhsTape | null): VhsAudioLine | null {
  const request = parseVhsAudioRequest(tapeId, lineIndex);
  if (!request) return null;
  const resolved = tape && tape.id === request.tapeId ? tape : tapeById(request.tapeId);
  const turn = resolved?.turns[request.lineIndex];
  if (!resolved || !turn) return null;
  return {
    tape: resolved,
    turn,
    lineIndex: request.lineIndex,
    voice: vhsVoiceForTurn(turn),
    cacheKey: `${resolved.id}:${request.lineIndex}:${vhsVoiceForTurn(turn)}`,
  };
}

export function vhsLineSsml(line: VhsAudioLine): { ssml: string; spokenCharacters: number } {
  const text = line.turn.line.replace(/\s+/g, ' ').trim();
  return {
    ssml: `<speak version="1.0" xml:lang="en-US" xmlns="http://www.w3.org/2001/10/synthesis"><voice name="${line.voice}">${escapeSsml(text)}</voice></speak>`,
    spokenCharacters: text.length,
  };
}
