/** Share funnel counts. No visitor IP, email, or account id belongs in these helpers. */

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

export type FunnelCounts = {
  opened: number;
  started: number;
  completed: number;
  signups: number;
  scoreAverage: number | null;
};

export type ChannelFunnels = Record<ShareChannel, FunnelCounts>;

export type ShareStat = {
  shareRef: string;
  title: string;
  createdAt: string;
  funnel: FunnelCounts;
  channels: ChannelFunnels;
};

const CHALLENGE_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Daily challenge shares need the day so two days are not both just "Daily challenge". */
export function shareTitleWithDay(title: string, day: string): string {
  const clean = title.replace(/\s+/g, ' ').trim() || 'Exercise';
  if (!CHALLENGE_DAY.test(day) || clean.includes(day)) return clean.slice(0, 80);
  return `${clean} · ${day}`.slice(0, 80);
}

/** Newest shared link first. Rows with no time stay after the dated ones, in their current order. */
export function orderShareStatsNewest(rows: ShareStat[]): ShareStat[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const leftTime = Date.parse(left.row.createdAt);
      const rightTime = Date.parse(right.row.createdAt);
      const leftKnown = Number.isFinite(leftTime);
      const rightKnown = Number.isFinite(rightTime);
      if (leftKnown && rightKnown && leftTime !== rightTime) return rightTime - leftTime;
      if (leftKnown !== rightKnown) return leftKnown ? -1 : 1;
      return left.index - right.index;
    })
    .map((item) => item.row);
}

export type ShareTotals = {
  funnel: FunnelCounts;
  channels: ChannelFunnels;
  exercises: ShareStat[];
};

export function shareChannel(value: string | null | undefined): ShareChannel | '' {
  const text = String(value ?? '').trim().toLowerCase();
  return (SHARE_CHANNELS as readonly string[]).includes(text) ? text as ShareChannel : '';
}

export function emptyFunnel(): FunnelCounts {
  return { opened: 0, started: 0, completed: 0, signups: 0, scoreAverage: null };
}

export function emptyChannelFunnels(): ChannelFunnels {
  return {
    wa: emptyFunnel(),
    email: emptyFunnel(),
    link: emptyFunnel(),
    other: emptyFunnel(),
  };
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

export function shareFunnelLine(funnel: FunnelCounts): string {
  const completed = funnel.completed > 0 && funnel.scoreAverage != null
    ? `Completado ${Math.floor(funnel.completed)} (media ${Math.floor(funnel.scoreAverage)}%)`
    : `Completado ${Math.max(0, Math.floor(funnel.completed))}`;
  return `Abierto ${Math.max(0, Math.floor(funnel.opened))} · Empezado ${Math.max(0, Math.floor(funnel.started))} · ${completed} · Registros ${Math.max(0, Math.floor(funnel.signups))}`;
}

export type ShareSheet = {
  shownUrl: string;
  whatsApp: string;
  email: string;
  native: { title: string; text: string; url: string };
  copy: string;
};

/** One message per channel. A missing tag keeps the plain link so sharing still works. */
export function shareSheet(input: {
  line: string;
  url: string;
  tagged?: Partial<Record<ShareChannel, string>>;
}): ShareSheet {
  const pick = (channel: ShareChannel) => input.tagged?.[channel] || input.url;
  const line = input.line;
  const emailBody = `${line}\n\n${pick('email')}`;
  return {
    shownUrl: pick('link'),
    whatsApp: `https://wa.me/?text=${encodeURIComponent(`${line}\n${pick('wa')}`)}`,
    email: `mailto:?subject=${encodeURIComponent('Can you beat my English score?')}&body=${encodeURIComponent(emailBody)}`,
    native: { title: 'Daily English Test', text: line, url: pick('other') },
    copy: `${line}\n${pick('link')}`,
  };
}

export function shareReportLines(stat: { funnel: FunnelCounts; channels: Partial<ChannelFunnels> }): string[] {
  const lines = [shareFunnelLine(stat.funnel)];
  for (const channel of SHARE_CHANNELS) {
    const funnel = stat.channels[channel];
    if (!funnel) continue;
    if (funnel.opened + funnel.started + funnel.completed + funnel.signups === 0) continue;
    lines.push(`${CHANNEL_LABEL[channel]}: ${shareFunnelLine(funnel)}`);
  }
  return lines;
}

function whole(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.floor(number);
}

export function funnelFrom(value: unknown): FunnelCounts {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const completed = whole(raw.completed);
  const average = raw.scoreAverage == null || raw.scoreAverage === '' ? null : Math.min(100, whole(raw.scoreAverage));
  return {
    opened: whole(raw.opened),
    started: whole(raw.started),
    completed,
    signups: whole(raw.signups),
    scoreAverage: completed > 0 && average != null ? average : null,
  };
}

function channelsFrom(value: unknown): ChannelFunnels {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const channels = emptyChannelFunnels();
  for (const channel of SHARE_CHANNELS) {
    if (raw[channel] && typeof raw[channel] === 'object') channels[channel] = funnelFrom(raw[channel]);
  }
  return channels;
}

export function normalizeShareStat(value: unknown): ShareStat | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const shareRef = String(raw.shareRef ?? raw.share_ref ?? '').trim().toLowerCase();
  if (!shareRef) return null;
  const created = String(raw.createdAt ?? raw.created_at ?? '').trim();
  return {
    shareRef,
    title: String(raw.title ?? 'Exercise').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Exercise',
    createdAt: Number.isFinite(Date.parse(created)) ? created : '',
    funnel: funnelFrom(raw),
    channels: channelsFrom(raw.channels),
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
  const exercises = orderShareStatsNewest(normalizeShareStats(raw.exercises));
  return {
    funnel: funnelFrom(raw),
    channels: channelsFrom(raw.channels),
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
