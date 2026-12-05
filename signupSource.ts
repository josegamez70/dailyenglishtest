import { decodeShare, shareIdFromPath } from './shareChallenge.ts';

export const SIGNUP_SOURCE_KEY = 'signup-source';
export const SIGNUP_SOURCE_SAVED_KEY = 'signup-source-saved';

export const SIGNUP_SOURCES = [
  'share',
  'daily_challenge_share',
  'tiktok',
  'instagram',
  'youtube',
  'google',
  'other_referrer',
  'direct',
] as const;

export type SignupSource = (typeof SIGNUP_SOURCES)[number];
export type ShareKind = '' | 'exercise' | 'daily_challenge';

export type SignupTouch = {
  v: 1;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  referrerHost: string;
  landingPath: string;
  shareCode: string;
  shareKind: ShareKind;
};

type Store = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

function clip(value: string | null | undefined, max: number): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function hostOf(value: string): string {
  try {
    if (!value) return '';
    return new URL(value).hostname.replace(/^www\./i, '').slice(0, 200);
  } catch {
    return '';
  }
}

/** A same-site referrer is not an outside source. */
export function externalReferrerHost(referrer: string, pageHost: string): string {
  const host = hostOf(referrer);
  const page = pageHost.replace(/^www\./i, '').toLowerCase();
  if (!host || host.toLowerCase() === page) return '';
  return host;
}

function channel(value: string): 'tiktok' | 'instagram' | 'youtube' | 'google' | '' {
  const text = value.toLowerCase().replace(/^www\./, '');
  if (!text) return '';
  if (text === 'tiktok' || text === 'tt' || text.includes('tiktok.com')) return 'tiktok';
  if (text === 'instagram' || text === 'ig' || text.includes('instagram.com')) return 'instagram';
  if (text === 'youtube' || text === 'yt' || text.includes('youtube.com') || text.includes('youtu.be')) return 'youtube';
  if (text === 'google' || text.includes('google.')) return 'google';
  return '';
}

export function normalizeSignupSource(touch: SignupTouch): SignupSource {
  if (touch.shareCode) return touch.shareKind === 'daily_challenge' ? 'daily_challenge_share' : 'share';
  return channel(touch.utmSource) || channel(touch.referrerHost) || (touch.referrerHost ? 'other_referrer' : 'direct');
}

export function signupUtm(touch: SignupTouch): Record<string, string> {
  const utm: Record<string, string> = {};
  if (touch.utmSource) utm.source = touch.utmSource;
  if (touch.utmMedium) utm.medium = touch.utmMedium;
  if (touch.utmCampaign) utm.campaign = touch.utmCampaign;
  return utm;
}

/** The first page of this visit. A share link wins over a campaign on that same page. */
export function touchFromLocation(input: { href: string; referrer: string }): SignupTouch {
  const url = new URL(input.href);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  let shareCode = shareIdFromPath(url.pathname);
  let shareKind: ShareKind = shareCode ? 'exercise' : '';
  if (!shareCode && path === '/share' && url.hash.length > 1) {
    shareCode = 'hash';
    const card = decodeShare(url.hash.slice(1));
    shareKind = card?.mode === 'challenge' ? 'daily_challenge' : 'exercise';
  }
  return {
    v: 1,
    utmSource: clip(url.searchParams.get('utm_source'), 80),
    utmMedium: clip(url.searchParams.get('utm_medium'), 80),
    utmCampaign: clip(url.searchParams.get('utm_campaign'), 80),
    referrerHost: externalReferrerHost(input.referrer, url.hostname),
    landingPath: `${path}${url.search}`.slice(0, 200),
    shareCode,
    shareKind,
  };
}

export function readStoredTouch(raw: string | null): SignupTouch | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SignupTouch>;
    if (parsed.v !== 1) return null;
    return {
      v: 1,
      utmSource: clip(parsed.utmSource, 80),
      utmMedium: clip(parsed.utmMedium, 80),
      utmCampaign: clip(parsed.utmCampaign, 80),
      referrerHost: clip(parsed.referrerHost, 200),
      landingPath: clip(parsed.landingPath, 200),
      shareCode: clip(parsed.shareCode, 80),
      shareKind: parsed.shareKind === 'daily_challenge' || parsed.shareKind === 'exercise' ? parsed.shareKind : '',
    };
  } catch {
    return null;
  }
}

/** Keep the first visit. A daily-challenge card can name a share that was saved as a plain exercise. */
export function storeFirstTouch(storage: Store, touch: SignupTouch): SignupTouch {
  const existing = readStoredTouch(storage.getItem(SIGNUP_SOURCE_KEY));
  if (existing) return existing;
  storage.setItem(SIGNUP_SOURCE_KEY, JSON.stringify(touch));
  return touch;
}

export function rememberShareKind(storage: Store, code: string, kind: ShareKind): SignupTouch | null {
  const existing = readStoredTouch(storage.getItem(SIGNUP_SOURCE_KEY));
  if (!existing || !existing.shareCode || existing.shareKind === 'daily_challenge') return existing;
  if (existing.shareCode !== code) return existing;
  if (kind !== 'daily_challenge') return existing;
  const next = { ...existing, shareKind: 'daily_challenge' as const };
  storage.setItem(SIGNUP_SOURCE_KEY, JSON.stringify(next));
  return next;
}

export function captureSignupSource(): SignupTouch | null {
  try {
    return storeFirstTouch(localStorage, touchFromLocation({ href: window.location.href, referrer: document.referrer }));
  } catch {
    return null;
  }
}

export function noteShareKind(code: string, kind: ShareKind): void {
  try {
    rememberShareKind(localStorage, code, kind);
  } catch {
    /* ignore */
  }
}
