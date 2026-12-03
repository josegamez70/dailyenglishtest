function clock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

function clean(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Title and description for a shared-exercise preview. The title leads with the score. */
export function shareOpenGraph(input: {
  title?: unknown;
  level?: unknown;
  handle?: unknown;
  score?: number | null;
  senderCorrect?: number | null;
  senderTotal?: number | null;
  senderSeconds?: number | null;
}): { title: string; description: string } {
  const name = clean(input.title, 80) || 'Daily English Test';
  const level = clean(input.level, 8);
  const subject = [name, level].filter(Boolean).join(' ');
  const who = clean(input.handle, 24).replace(/^@/, '');
  const named = who ? `@${who}` : '';
  const hasCount = typeof input.senderCorrect === 'number'
    && typeof input.senderTotal === 'number'
    && input.senderTotal > 0
    && input.senderCorrect >= 0
    && input.senderCorrect <= input.senderTotal;
  const time = hasCount && typeof input.senderSeconds === 'number' && input.senderSeconds >= 0
    ? ` in ${clock(input.senderSeconds)}`
    : '';
  const beat = hasCount
    ? `Can you beat ${input.senderCorrect}/${input.senderTotal}${time}?`
    : input.score == null
      ? 'Can you try this exercise?'
      : `Can you beat ${input.score}%?`;
  const description = hasCount
    ? `${named || 'The sender'} got ${input.senderCorrect}/${input.senderTotal}${time} — can you beat it?`
    : input.score == null
      ? (named ? `Can you try this exercise? — ${named}` : 'Can you try this exercise?')
      : (named ? `I scored ${input.score}% — can you beat it? — ${named}` : `I scored ${input.score}% — can you beat it?`);
  return { title: `${beat} – ${subject}`.slice(0, 160), description };
}
