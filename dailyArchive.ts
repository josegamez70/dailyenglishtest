import type { Adventure } from './situations/adventure.ts';
import type { SituationLevel } from './situations/types.ts';

export type PastDailyAdventure = {
  day: string;
  level: SituationLevel;
  title: string;
  placeId: string;
  adventure: Adventure;
  clips: Record<string, string>;
};

/** Adventure rows from earlier days. Today's visit and older straight-line rows stay out. */
export function pastDailyAdventures(
  rows: readonly { madrid_day?: string; level?: string; payload?: unknown }[],
  today: string,
): PastDailyAdventure[] {
  const items: PastDailyAdventure[] = [];
  for (const row of rows) {
    const day = String(row.madrid_day ?? '').slice(0, 10);
    const level = row.level === 'B1' || row.level === 'B2' || row.level === 'C1' ? row.level : null;
    if (!day || !level || day >= today) continue;
    const payload = row.payload && typeof row.payload === 'object' ? row.payload as Record<string, unknown> : {};
    if (payload.format !== 'adventure' || !payload.adventure || typeof payload.adventure !== 'object') continue;
    const adventure = payload.adventure as Adventure;
    const clips = payload.clips && typeof payload.clips === 'object' ? payload.clips as Record<string, string> : {};
    items.push({
      day,
      level,
      title: adventure.title || 'Situation',
      placeId: typeof payload.placeId === 'string' ? payload.placeId : adventure.situationId,
      adventure,
      clips,
    });
  }
  return items.sort((left, right) => right.day.localeCompare(left.day) || left.level.localeCompare(right.level));
}

/** Preview rehearsals use a 2099 date so they cannot take tonight's real row. */
export function isDailyRehearsalDay(value: unknown): value is string {
  return typeof value === 'string' && /^2099-\d{2}-\d{2}$/.test(value);
}

export function pastAdventureLabel(entry: PastDailyAdventure): string {
  const [year, month, date] = entry.day.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const name = months[Number(month) - 1] ?? month;
  return `${Number(date)} ${name} ${year} · ${entry.title} · ${entry.level}`;
}
