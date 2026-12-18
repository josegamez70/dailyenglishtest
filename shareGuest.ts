export const SHARE_MISSED_KEY = 'share-missed-vocab';

export type ShareMissInput = {
  correct: boolean;
  term?: string;
  keyword?: string;
  answer: string;
  explanation: string;
  prompt: string;
  sourceType?: '' | 'reading' | 'listening';
};

export type ShareMissDraft = {
  term: string;
  meaning: string;
  example: string;
  sourceType: '' | 'reading' | 'listening';
  lessonTitle: string;
  topic: string;
  level: string;
};

/** The badge shown on a shared exercise. Blank when the lesson has no level. */
export function shareLevelBadge(level: unknown): string {
  const raw = typeof level === 'string' ? level.replace(/\s+/g, ' ').trim() : '';
  const key = raw.toLowerCase();
  if (!key) return '';
  if (key === 'beginner' || key === 'b1') return 'Nivel B1';
  if (key === 'intermediate' || key === 'b2') return 'Nivel B2';
  if (key === 'advanced' || key === 'c1') return 'Nivel C1';
  if (/^(a1|a2|b1|b2|c1|c2)$/i.test(raw)) return `Nivel ${raw.toUpperCase()}`;
  return '';
}

function clip(value: string, max: number): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  const base = (space > 20 ? cut.slice(0, space) : cut).trimEnd();
  return `${base}…`;
}

function chipLabel(item: ShareMissInput): string {
  const term = (item.term ?? '').replace(/\s+/g, ' ').trim();
  if (term) return clip(term, 48);
  const keyword = (item.keyword ?? '').replace(/\s+/g, ' ').trim();
  if (keyword && keyword.split(' ').length <= 4) return clip(keyword, 48);
  const answer = item.answer.split('\n').map((line) => line.trim()).find(Boolean) ?? '';
  if (answer) return clip(answer, 48);
  return clip(item.prompt, 48);
}

/** Real missed answers only. Repeated labels are kept once, up to six. */
export function shareMissLabels(items: ShareMissInput[], limit = 6): string[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (item.correct) continue;
    const label = chipLabel(item);
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
    if (labels.length >= limit) break;
  }
  return labels;
}

export function shareMissDrafts(
  items: ShareMissInput[],
  context: { sourceType: '' | 'reading' | 'listening'; lessonTitle: string; topic: string; level: string },
): ShareMissDraft[] {
  const labels = new Set(shareMissLabels(items).map((label) => label.toLowerCase()));
  const drafts: ShareMissDraft[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (item.correct) continue;
    const label = chipLabel(item);
    const key = label.toLowerCase();
    if (!labels.has(key) || seen.has(key)) continue;
    seen.add(key);
    const meaning = item.explanation.replace(/\s+/g, ' ').trim() || item.prompt.replace(/\s+/g, ' ').trim();
    drafts.push({
      term: label.replace(/…$/, ''),
      meaning: meaning.slice(0, 400),
      example: '',
      sourceType: item.sourceType ?? context.sourceType,
      lessonTitle: context.lessonTitle.slice(0, 120),
      topic: context.topic.slice(0, 80),
      level: context.level.slice(0, 40),
    });
  }
  return drafts;
}

export function stashShareWords(words: ShareMissDraft[]): void {
  if (!words.length || typeof localStorage === 'undefined') return;
  localStorage.setItem(SHARE_MISSED_KEY, JSON.stringify(words));
}

export function readStashedShareWords(): ShareMissDraft[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHARE_MISSED_KEY) || 'null') as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      if (!entry || typeof entry !== 'object') return [];
      const row = entry as Partial<ShareMissDraft>;
      const term = typeof row.term === 'string' ? row.term.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
      if (!term) return [];
      const source = row.sourceType === 'reading' || row.sourceType === 'listening' ? row.sourceType : '';
      return [{
        term,
        meaning: typeof row.meaning === 'string' ? row.meaning.slice(0, 400) : '',
        example: typeof row.example === 'string' ? row.example.slice(0, 240) : '',
        sourceType: source,
        lessonTitle: typeof row.lessonTitle === 'string' ? row.lessonTitle.slice(0, 120) : '',
        topic: typeof row.topic === 'string' ? row.topic.slice(0, 80) : '',
        level: typeof row.level === 'string' ? row.level.slice(0, 40) : '',
      }];
    });
  } catch {
    return [];
  }
}

export function clearStashedShareWords(): void {
  try {
    localStorage.removeItem(SHARE_MISSED_KEY);
  } catch {
    /* ignore */
  }
}
