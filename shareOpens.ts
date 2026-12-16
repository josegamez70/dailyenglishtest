/** Share-open counts. No visitor IP, email, or account id belongs in these helpers. */

export const SHARE_CHANNELS = ['wa', 'email', 'link', 'other'] as const;

export type ShareChannel = (typeof SHARE_CHANNELS)[number];

export const SHARE_OPEN_WINDOW_MS = 24 * 60 * 60 * 1000;

export const SHARE_VISITOR_KEY = 'det-share-visitor';

const SEND_ID = /^[abcdefghjkmnpqrstuvwxyz23456789]{7}$/;
const DEDUPE_KEY = /^[0-9a-f]{32}$/;

const CHANNEL_LABEL: Record<ShareChannel, string> = {
  wa: 'WhatsApp',
  email: 'Email',
  link: 'Enlace',
  other: 'Otro',
};

export type ChannelCounts = Record<ShareChannel, number>;

export type ShareStat = {
  shareRef: string;
  title: string;
  people: number;
  channels: ChannelCounts;
};

export type ShareTotals = {
  people: number;
  channels: ChannelCounts;
  exercises: ShareStat[];
};

export function shareChannel(value: string | null | undefined): ShareChannel | '' {
  const text = String(value ?? '').trim().toLowerCase();
  return (SHARE_CHANNELS as readonly string[]).includes(text) ? text as ShareChannel : '';
}

export function emptyChannels(): ChannelCounts {
  return { wa: 0, email: 0, link: 0, other: 0 };
}

/** Add ?s=<id>&c=<channel> without dropping a hash or any other query. */
export function withShareChannel(url: string, shareId: string, channel: ShareChannel): string {
  const id = shareId.trim().toLowerCase();
  const parsed = new URL(url);
  if (SEND_ID.test(id)) parsed.searchParams.set('s', id);
  parsed.searchParams.set('c', channel);
  return parsed.toString();
}

/** The open the page should report. Missing or unknown values report nothing. */
export function shareOpenQuery(search: string): { shareId: string; channel: ShareChannel } | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const shareId = (params.get('s') ?? '').trim().toLowerCase();
  const channel = shareChannel(params.get('c'));
  if (!channel || !SEND_ID.test(shareId)) return null;
  return { shareId, channel };
}

/** A reload of the same link from the same browser counts again only after 24 hours. */
export function shareOpenDue(lastOpenedAt: number | null, now: number): boolean {
  if (lastOpenedAt == null || !Number.isFinite(lastOpenedAt)) return true;
  return now - lastOpenedAt >= SHARE_OPEN_WINDOW_MS;
}

export function shareOpenLine(counts: { people: number; channels: Partial<ChannelCounts> }): string {
  const people = Math.max(0, Math.floor(counts.people));
  const head = `Abierto por ${people} ${people === 1 ? 'persona' : 'personas'}`;
  const parts = SHARE_CHANNELS.flatMap((channel) => {
    const count = Math.max(0, Math.floor(counts.channels[channel] ?? 0));
    return count > 0 ? [`${CHANNEL_LABEL[channel]} ${count}`] : [];
  });
  return parts.length > 0 ? `${head} · ${parts.join(' · ')}` : head;
}

function whole(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.floor(number);
}

function channelsFrom(value: unknown): ChannelCounts {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    wa: whole(raw.wa),
    email: whole(raw.email),
    link: whole(raw.link),
    other: whole(raw.other),
  };
}

export function normalizeShareStat(value: unknown): ShareStat | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const shareRef = String(raw.shareRef ?? raw.share_ref ?? '').trim().toLowerCase();
  if (!shareRef) return null;
  const channels = channelsFrom(raw.channels);
  const summed = channels.wa + channels.email + channels.link + channels.other;
  return {
    shareRef,
    title: String(raw.title ?? 'Exercise').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Exercise',
    people: whole(raw.people) || summed,
    channels,
  };
}

export function normalizeShareStats(value: unknown): ShareStat[] {
  const rows = Array.isArray(value) ? value : [];
  return rows.flatMap((row) => {
    const stat = normalizeShareStat(row);
    return stat ? [stat] : [];
  });
}

export function normalizeShareTotals(value: unknown): ShareTotals {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const exercises = normalizeShareStats(raw.exercises);
  const channels = raw.channels ? channelsFrom(raw.channels) : exercises.reduce((sum, row) => ({
    wa: sum.wa + row.channels.wa,
    email: sum.email + row.channels.email,
    link: sum.link + row.channels.link,
    other: sum.other + row.channels.other,
  }), emptyChannels());
  const summed = channels.wa + channels.email + channels.link + channels.other;
  return {
    people: raw.people == null ? summed : whole(raw.people),
    channels,
    exercises,
  };
}

type KeyStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

let memoryVisitorKey = '';

export function randomDedupeKey(bytes = new Uint8Array(16)): string {
  crypto.getRandomValues(bytes);
  return [...bytes].map((part) => part.toString(16).padStart(2, '0')).join('');
}

/** A random key kept in this browser. It is not derived from the person. */
export function visitorDedupeKey(store?: KeyStore | null): string {
  try {
    const saved = store?.getItem(SHARE_VISITOR_KEY) ?? '';
    if (DEDUPE_KEY.test(saved)) {
      memoryVisitorKey = saved;
      return saved;
    }
    if (!DEDUPE_KEY.test(memoryVisitorKey)) memoryVisitorKey = randomDedupeKey();
    store?.setItem(SHARE_VISITOR_KEY, memoryVisitorKey);
    return memoryVisitorKey;
  } catch {
    if (!DEDUPE_KEY.test(memoryVisitorKey)) memoryVisitorKey = randomDedupeKey();
    return memoryVisitorKey;
  }
}
