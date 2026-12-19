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

export type VhsCue = {
  index: number;
  offsetMs: number;
  totalMs: number;
};

/** Place an elapsed time on the measured clip lengths. The active line is the clip that contains that time. */
export function cueFromDurations(durationsMs: readonly number[], elapsedMs: number): VhsCue {
  const clean = durationsMs.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const totalMs = clean.reduce((sum, value) => sum + value, 0);
  if (!clean.length || totalMs <= 0) return { index: 0, offsetMs: 0, totalMs: 0 };
  const clamped = Math.max(0, Math.min(elapsedMs, totalMs));
  let passed = 0;
  for (let index = 0; index < clean.length; index += 1) {
    const next = passed + clean[index];
    if (clamped < next || index === clean.length - 1) {
      return { index, offsetMs: Math.max(0, Math.min(clean[index], clamped - passed)), totalMs };
    }
    passed = next;
  }
  return { index: clean.length - 1, offsetMs: clean[clean.length - 1], totalMs };
}

export function elapsedFromCue(durationsMs: readonly number[], index: number, offsetMs: number): number {
  let passed = 0;
  for (let i = 0; i < index && i < durationsMs.length; i += 1) passed += Math.max(0, durationsMs[i] || 0);
  return passed + Math.max(0, offsetMs);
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
