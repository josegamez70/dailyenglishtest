import { accessToken } from './auth';
import type { ArchivedDailyExample } from './dailySituation';
import type { SituationLevel, SituationScenario } from './situations/types';

export type DailyFinish = {
  level: SituationLevel;
  endingId: string;
  percent: number;
  quizScore: number;
  quizTotal: number;
  missionAchieved: boolean;
};

export type DailySituationView = {
  ok: boolean;
  signedIn: boolean;
  missing: boolean;
  day: string;
  level: SituationLevel;
  situation: SituationScenario | null;
  finished: DailyFinish | null;
  message?: string;
};

async function postSituation(body: unknown): Promise<DailySituationView> {
  const token = await accessToken();
  if (!token) {
    return { ok: false, signedIn: false, missing: false, day: '', level: 'B1', situation: null, finished: null };
  }
  const response = await fetch('/api/daily-situation', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null) as DailySituationView | null;
  if (!payload || typeof payload !== 'object') {
    return { ok: false, signedIn: true, missing: false, day: '', level: 'B1', situation: null, finished: null, message: 'Today\'s situation is not ready yet.' };
  }
  return payload;
}

export function loadDailySituation(level: SituationLevel): Promise<DailySituationView> {
  return postSituation({ action: 'load', level });
}

export function completeDailySituation(input: {
  level: SituationLevel;
  endingId: string;
  percent: number;
  quizScore: number;
  quizTotal: number;
  missionAchieved: boolean;
}): Promise<DailySituationView> {
  return postSituation({ action: 'complete', ...input });
}

export type ArchivedDailyExampleView = ArchivedDailyExample;

export type ArchivedDailyLoad = {
  ok: boolean;
  missing: boolean;
  example: (ArchivedDailyExampleView & { situation: SituationScenario }) | null;
  message?: string;
};

async function postArchive(body: unknown): Promise<unknown> {
  const response = await fetch('/api/daily-situation', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return response.json().catch(() => null);
}

export async function loadArchivedDailyExamples(): Promise<{ ok: boolean; missing: boolean; examples: ArchivedDailyExampleView[] }> {
  const payload = await postArchive({ action: 'archive' }) as { ok?: boolean; missing?: boolean; examples?: ArchivedDailyExampleView[] } | null;
  if (!payload || typeof payload !== 'object') return { ok: false, missing: false, examples: [] };
  return {
    ok: payload.ok === true,
    missing: payload.missing === true,
    examples: Array.isArray(payload.examples) ? payload.examples : [],
  };
}

export async function loadArchivedDailyExample(day: string, level: SituationLevel): Promise<ArchivedDailyLoad> {
  const payload = await postArchive({ action: 'archive-load', day, level }) as ArchivedDailyLoad | null;
  if (!payload || typeof payload !== 'object') {
    return { ok: false, missing: false, example: null, message: 'That example is not available.' };
  }
  return {
    ok: payload.ok === true,
    missing: payload.missing === true,
    example: payload.example ?? null,
    message: payload.message,
  };
}
