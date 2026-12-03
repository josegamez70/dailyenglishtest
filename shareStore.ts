import { getSupabase } from './auth';
import { profileHandle } from './profileHandle';
import { publicLesson, type ShareCard } from './shareChallenge';

const SHARE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function storeSharedCard(line: string, card: ShareCard): Promise<{ line: string; url: string } | null> {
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
  return { line, url: `${window.location.origin.replace(/\/+$/, '')}/s/${data}` };
}

/** A short exercise keeps its hash link. A card that cannot fit in a URL is stored and shared as /s/<id>. */
export async function publishShareLink(link: { line: string; url?: string; card?: ShareCard }): Promise<{ line: string; url: string } | null> {
  if (link.card && !link.url) return storeSharedCard(link.line, link.card);
  if (!link.url) return null;
  return { line: link.line, url: link.url };
}

export async function loadSharedExercise(id: string): Promise<ShareCard | null> {
  if (!SHARE_ID.test(id)) return null;
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('read_shared_exercise', { p_id: id });
  if (error || !data || typeof data !== 'object') return null;
  const row = data as {
    handle?: string;
    sender_correct?: number | null;
    sender_total?: number | null;
    sender_seconds?: number | null;
    payload?: unknown;
  };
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
