import { getSupabase } from './auth';
import { profileHandle } from './profileHandle';
import { publicLesson, resolvePublishedShare, shareIdFromPath, type ShareCard } from './shareChallenge';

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
