import { getSupabase } from './auth';
import { profileHandle } from './profileHandle';
import { publicLesson, resolvePublishedShare, shareIdFromPath, type ShareCard } from './shareChallenge';
import {
  normalizeShareStats,
  orderShareStatsNewest,
  SHARE_CHANNELS,
  shareOpenQuery,
  shareTitleWithDay,
  visitorDedupeKey,
  withShareChannel,
  type ShareChannel,
  type ShareStat,
} from './shareOpens';
import { madridDayKey } from './tasks';

const SHARE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHARE_CODE = /^[abcdefghjkmnpqrstuvwxyz23456789]{7}$/;

type ShareRow = {
  handle?: string;
  sender_correct?: number | null;
  sender_total?: number | null;
  sender_seconds?: number | null;
  payload?: unknown;
};

function shareOrigin(): string {
  return window.location.origin.replace(/\/+$/, '');
}

function cardFromRow(row: ShareRow): ShareCard | null {
  const payload = row.payload;
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload as ShareCard;
  if (raw.v !== 1) return null;
  const lesson = publicLesson(raw.mode, raw.lesson);
  if (!lesson) return null;
  const fromRow = (value: number | null | undefined, fallback: number | null) => (
    typeof value === 'number' ? value : fallback
  );
  return {
    ...raw,
    handle: profileHandle(String(row.handle || raw.handle || '')),
    senderCorrect: fromRow(row.sender_correct, raw.senderCorrect ?? null),
    senderTotal: fromRow(row.sender_total, raw.senderTotal ?? null),
    senderSeconds: fromRow(row.sender_seconds, raw.senderSeconds ?? null),
    lesson,
  };
}

async function storeShareCode(card: ShareCard): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase || typeof window === 'undefined') return null;
  const { data, error } = await supabase.rpc('create_share_code', {
    p_handle: card.handle.replace(/^@/, ''),
    p_score: card.percent,
    p_payload: card,
    p_sender_correct: card.senderCorrect,
    p_sender_total: card.senderTotal,
    p_sender_seconds: card.senderSeconds,
  });
  if (error || typeof data !== 'string' || !SHARE_CODE.test(data)) return null;
  return `${shareOrigin()}/s/${data}`;
}

async function storeSharedCard(card: ShareCard): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase || typeof window === 'undefined') return null;
  const { data, error } = await supabase.rpc('create_shared_exercise', {
    p_handle: card.handle.replace(/^@/, ''),
    p_score: card.percent,
    p_payload: card,
    p_sender_correct: card.senderCorrect,
    p_sender_total: card.senderTotal,
    p_sender_seconds: card.senderSeconds,
  });
  if (error || typeof data !== 'string' || !SHARE_ID.test(data)) return null;
  return `${shareOrigin()}/s/${data}`;
}

/** Save a 7-character /s/<code>. If that save fails, keep the hash link. A card with no hash still uses the older uuid link. */
export async function publishShareLink(link: { line: string; url?: string; card?: ShareCard }): Promise<{ line: string; url: string } | null> {
  const shortUrl = link.card ? await storeShareCode(link.card) : null;
  const legacyUrl = !shortUrl && link.card && !link.url ? await storeSharedCard(link.card) : null;
  return resolvePublishedShare({
    line: link.line,
    shortUrl,
    fallbackUrl: link.url,
    legacyUrl,
  });
}

/** Save one share row per channel before the learner taps a button. A failed save is omitted. */
export async function prepareShareTags(url: string): Promise<Partial<Record<ShareChannel, string>>> {
  const tagged: Partial<Record<ShareChannel, string>> = {};
  await Promise.all(SHARE_CHANNELS.map(async (channel) => {
    const next = await stampShareUrl(url, channel);
    if (next !== url) tagged[channel] = next;
  }));
  return tagged;
}

/** Remember which channel this link was shared on. A failed save keeps the original link. */
export async function stampShareUrl(url: string, channel: ShareChannel): Promise<string> {
  let ref = '';
  try { ref = shareIdFromPath(new URL(url).pathname); } catch { return url; }
  if (!ref) return url;
  const supabase = getSupabase();
  if (!supabase) return url;
  const { data, error } = await supabase.rpc('record_exercise_share', {
    p_share_ref: ref,
    p_channel: channel,
  });
  if (error || typeof data !== 'string' || !data) return url;
  return withShareChannel(url, data, channel);
}

async function shareTimes(supabase: NonNullable<ReturnType<typeof getSupabase>>): Promise<Map<string, string>> {
  const times = new Map<string, string>();
  const { data, error } = await supabase
    .from('exercise_share_sends')
    .select('share_ref, created_at')
    .order('created_at', { ascending: false });
  if (error || !Array.isArray(data)) return times;
  for (const row of data) {
    const ref = String((row as { share_ref?: string }).share_ref ?? '').trim().toLowerCase();
    const created = String((row as { created_at?: string }).created_at ?? '');
    if (!ref || !Number.isFinite(Date.parse(created))) continue;
    const previous = times.get(ref);
    if (!previous || Date.parse(created) < Date.parse(previous)) times.set(ref, created);
  }
  return times;
}

async function challengeDayFor(ref: string): Promise<string> {
  const card = await loadSharedExercise(ref);
  const day = card?.mode === 'challenge' ? String(card.lesson.day ?? '') : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '';
}

export async function loadMyShareStats(): Promise<ShareStat[] | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('my_exercise_share_stats');
  if (error) return null;
  const times = await shareTimes(supabase);
  const rows = normalizeShareStats(data).map((row) => ({
    ...row,
    createdAt: row.createdAt || times.get(row.shareRef) || '',
  }));
  const dated = await Promise.all(rows.map(async (row) => {
    if (!/^daily challenge\b/i.test(row.title) || /\d{4}-\d{2}-\d{2}/.test(row.title)) return row;
    const day = await challengeDayFor(row.shareRef);
    const fallback = !day && row.createdAt ? madridDayKey(new Date(row.createdAt)) : '';
    return { ...row, title: shareTitleWithDay(row.title, day || fallback) };
  }));
  return orderShareStatsNewest(dated);
}

/** Start, finish, or signup. The same browser key counts once per step. Link previews never call this. */
export async function logExerciseShareEvent(input: {
  shareId: string;
  channel: ShareChannel;
  kind: 'start' | 'complete' | 'signup';
  signedIn: boolean;
  score: number | null;
}): Promise<void> {
  const open = shareOpenQuery(`?s=${input.shareId}&c=${input.channel}`);
  if (!open || typeof window === 'undefined') return;
  const supabase = getSupabase();
  if (!supabase) return;
  const dedupeKey = visitorDedupeKey(window.localStorage);
  await supabase.rpc('log_exercise_share_event', {
    p_share_id: open.shareId,
    p_channel: open.channel,
    p_kind: input.kind,
    p_dedupe_key: dedupeKey,
    p_signed_in: input.signedIn,
    p_score: input.kind === 'complete' ? input.score : null,
  });
}

/** Called from the open page after it has loaded. Link previews never reach this. */
export async function logExerciseShareOpen(input: { shareId: string; channel: ShareChannel; signedIn: boolean }): Promise<void> {
  const open = shareOpenQuery(`?s=${input.shareId}&c=${input.channel}`);
  if (!open || typeof window === 'undefined') return;
  const supabase = getSupabase();
  if (!supabase) return;
  const dedupeKey = visitorDedupeKey(window.localStorage);
  await supabase.rpc('log_exercise_share_open', {
    p_share_id: open.shareId,
    p_channel: open.channel,
    p_dedupe_key: dedupeKey,
    p_signed_in: input.signedIn,
  });
}

export async function loadSharedExercise(id: string): Promise<ShareCard | null> {
  const code = shareIdFromPath(`/s/${id}`);
  if (!code) return null;
  const supabase = getSupabase();
  if (!supabase) return null;
  const query = SHARE_CODE.test(code)
    ? supabase.rpc('read_share_code', { p_code: code })
    : supabase.rpc('read_shared_exercise', { p_id: code });
  const { data, error } = await query;
  if (error || !data || typeof data !== 'object') return null;
  return cardFromRow(data as ShareRow);
}
