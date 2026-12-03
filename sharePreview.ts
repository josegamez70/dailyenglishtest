import { escapeInviteHtml } from './invitePreview.ts';

const TITLE_MAX = 65;

function clock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

function clean(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** A known band becomes B1, B2, or C1. Anything else stays as the full name. */
export function shareLevelLabel(level: unknown): string {
  const raw = typeof level === 'string' ? level.replace(/\s+/g, ' ').trim() : '';
  const key = raw.toLowerCase();
  if (key === 'b1' || key === 'beginner' || key === 'a1' || key === 'a2') return 'B1';
  if (key === 'b2' || key === 'intermediate') return 'B2';
  if (key === 'c1' || key === 'c2' || key === 'advanced') return 'C1';
  return raw;
}

function fitShareTitle(beat: string, name: string, level: string): string {
  const separator = ' – ';
  const suffix = level ? ` ${level}` : '';
  const room = TITLE_MAX - beat.length - separator.length - suffix.length;
  let exercise = name;
  if (exercise.length > room) {
    exercise = room > 1 ? `${exercise.slice(0, room - 1).trimEnd()}…` : '';
  }
  const subject = [exercise, level].filter(Boolean).join(' ');
  return subject ? `${beat}${separator}${subject}` : beat;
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
  const level = shareLevelLabel(input.level);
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
  return { title: fitShareTitle(beat, name, level), description };
}

/** Chat-preview document. The image is the site's own 1200×630 brand card. */
export function sharePreviewHtml(input: {
  pageUrl: string;
  imageUrl: string;
  title: string;
  description: string;
}): string {
  const title = escapeInviteHtml(input.title);
  const description = escapeInviteHtml(input.description);
  const url = escapeInviteHtml(input.pageUrl);
  const image = escapeInviteHtml(input.imageUrl);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<meta name="description" content="${description}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Daily English Test" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${image}" />
<meta property="og:image:secure_url" content="${image}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Daily English Test" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${description}" />
<meta name="twitter:image" content="${image}" />
</head>
<body><p>${title}</p><p>${description}</p></body>
</html>`;
}
