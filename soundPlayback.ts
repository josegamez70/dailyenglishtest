/** A blocked autoplay is not a broken file. A real failure is a media error, or a play the person started. */
export function autoplayFailureMessage(error: { name?: string } | null | undefined, mediaFailed: boolean): string | null {
  if (mediaFailed) return 'Could not play audio. Please try again.';
  if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') return null;
  return null;
}

export function userPlayFailureMessage(): string {
  return 'Could not play audio. Please try again.';
}

export function clipStatusLabel(input: {
  error: string | null;
  playing: boolean;
  elapsedMs: number;
  durationMs: number;
}): string {
  if (input.error) return 'Audio problem';
  if (input.playing) return 'Playing';
  if (input.elapsedMs > 0 && input.durationMs > 0 && input.elapsedMs >= input.durationMs - 250) return 'Finished';
  if (input.elapsedMs > 0) return 'Paused';
  if (input.durationMs) return 'Ready';
  return 'Loading';
}
