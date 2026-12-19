import type { VhsTurn } from './data/vhsTapes.ts';

export const VHS_SPEECH_RATE = 0.92;

export function turnDurationMs(line: string, rate = VHS_SPEECH_RATE): number {
  const words = line.split(/\s+/).filter(Boolean).length;
  const perWord = rate < 1 ? 360 : 280;
  return Math.max(1400, words * perWord + 480);
}

export function tapeDurationMs(turns: VhsTurn[], rate = VHS_SPEECH_RATE): number {
  return turns.reduce((sum, turn) => sum + turnDurationMs(turn.line, rate), 0);
}

export function turnStartsMs(turns: VhsTurn[], rate = VHS_SPEECH_RATE): number[] {
  const starts: number[] = [];
  let at = 0;
  for (const turn of turns) {
    starts.push(at);
    at += turnDurationMs(turn.line, rate);
  }
  return starts;
}

export function turnIndexAt(turns: VhsTurn[], elapsedMs: number, rate = VHS_SPEECH_RATE): number {
  if (!turns.length) return 0;
  const starts = turnStartsMs(turns, rate);
  let index = 0;
  for (let i = 0; i < starts.length; i += 1) {
    if (elapsedMs >= starts[i]) index = i;
  }
  return index;
}

export function rewindMs(elapsedMs: number, stepMs = 5000): number {
  return Math.max(0, elapsedMs - stepMs);
}

export function formatVhsClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function cleanLookupWord(surface: string): string {
  return surface.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '').trim();
}
