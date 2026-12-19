export const VHS_PROGRESS_KEY = 'vhs-tape-progress';

export type VhsStamp = {
  score: number;
  total: number;
  seen: true;
};

type Store = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

function storage(): Store | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function readVhsProgress(store: Store | null = storage()): Record<string, VhsStamp> {
  if (!store) return {};
  try {
    const parsed = JSON.parse(store.getItem(VHS_PROGRESS_KEY) || 'null') as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, VhsStamp> = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const row = value as Partial<VhsStamp>;
      const score = Number(row.score);
      const total = Number(row.total);
      if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0) continue;
      out[id] = { score: Math.max(0, Math.round(score)), total: Math.round(total), seen: true };
    }
    return out;
  } catch {
    return {};
  }
}

export function markVhsSeen(id: string, score: number, total: number, store: Store | null = storage()): Record<string, VhsStamp> {
  const next = readVhsProgress(store);
  next[id] = {
    score: Math.max(0, Math.round(score)),
    total: Math.max(1, Math.round(total)),
    seen: true,
  };
  try {
    store?.setItem(VHS_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* the shelf can still show the stamp for this visit */
  }
  return next;
}

export function stampLabel(stamp: VhsStamp | undefined): string {
  if (!stamp) return '';
  return `WATCHED · ${stamp.score}/${stamp.total}`;
}
