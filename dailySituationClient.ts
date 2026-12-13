import { accessToken } from './auth';
import type { PastDailyAdventure } from './dailyArchive';
import type { Adventure } from './situations/adventure';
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
  adventure?: Adventure | null;
  clips?: Record<string, string>;
  format?: 'both' | 'adventure' | 'linear';
  rehearse?: string;
  archive?: PastDailyAdventure[];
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

export function loadDailySituation(level: SituationLevel, day?: string): Promise<DailySituationView> {
  return postSituation({ action: 'load', level, ...(day ? { day } : {}) });
}

export function rehearseDailySituation(level: SituationLevel, day = '2099-01-15'): Promise<DailySituationView> {
  return postSituation({ action: 'rehearse', level, day });
}

export async function loadDailyArchive(): Promise<PastDailyAdventure[]> {
  const view = await postSituation({ action: 'archive' });
  return view.archive ?? [];
}

export function completeDailySituation(input: {
  level: SituationLevel;
  endingId: string;
  percent: number;
  quizScore: number;
  quizTotal: number;
  missionAchieved: boolean;
  day?: string;
}): Promise<DailySituationView> {
  return postSituation({ action: 'complete', ...input });
}
