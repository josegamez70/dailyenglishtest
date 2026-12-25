import type { VhsShelfCard } from './dailyVhs';
import type { VhsTape } from './data/vhsTapes';

export type DailyVhsView = {
  ok: boolean;
  missing: boolean;
  day: string;
  tape: VhsTape | null;
  fallback: boolean;
  message?: string;
};

export type DailyVhsArchiveView = {
  ok: boolean;
  missing: boolean;
  day: string;
  cards: VhsShelfCard[];
};

async function postDailyVhs(body: unknown): Promise<unknown> {
  const response = await fetch('/api/daily-vhs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return response.json().catch(() => null);
}

export async function loadDailyVhs(): Promise<DailyVhsView> {
  const payload = await postDailyVhs({ action: 'load' }) as DailyVhsView | null;
  if (!payload || typeof payload !== 'object') {
    return { ok: false, missing: false, day: '', tape: null, fallback: false, message: 'Today\'s tape is not ready yet.' };
  }
  return {
    ok: payload.ok === true,
    missing: payload.missing === true,
    day: typeof payload.day === 'string' ? payload.day : '',
    tape: payload.tape ?? null,
    fallback: payload.fallback === true,
    message: payload.message,
  };
}

export async function loadArchivedDailyVhs(): Promise<DailyVhsArchiveView> {
  const payload = await postDailyVhs({ action: 'archive' }) as DailyVhsArchiveView | null;
  if (!payload || typeof payload !== 'object') return { ok: false, missing: false, day: '', cards: [] };
  return {
    ok: payload.ok === true,
    missing: payload.missing === true,
    day: typeof payload.day === 'string' ? payload.day : '',
    cards: Array.isArray(payload.cards) ? payload.cards : [],
  };
}

export async function loadArchivedDailyVhsTape(day: string): Promise<{ ok: boolean; missing: boolean; tape: VhsTape | null; message?: string }> {
  const payload = await postDailyVhs({ action: 'archive-load', day }) as { ok?: boolean; missing?: boolean; tape?: VhsTape | null; message?: string } | null;
  if (!payload || typeof payload !== 'object') {
    return { ok: false, missing: false, tape: null, message: 'That tape is not available.' };
  }
  return {
    ok: payload.ok === true,
    missing: payload.missing === true,
    tape: payload.tape ?? null,
    message: payload.message,
  };
}
