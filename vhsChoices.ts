/** Stable shuffle so a question keeps the same option order on every visit. */
export function shuffleChoices(options: readonly string[], seed: string): string[] {
  const next = [...options];
  let state = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    state ^= seed.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  for (let i = next.length - 1; i > 0; i -= 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const j = (state >>> 0) % (i + 1);
    const swap = next[i];
    next[i] = next[j];
    next[j] = swap;
  }
  return next;
}

export function answerIndex(options: readonly string[], answer: string): number {
  return options.findIndex((option) => option === answer);
}
