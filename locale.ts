/** First-contact UI locale. Spanish stays the default and keeps today's URLs. */
export type UiLocale = 'es' | 'it';

export const UI_LOCALE_KEY = 'ui-locale';
export const SITE_ORIGIN = 'https://dailyenglishtest.es';

export const LOCALIZED_APP_PATHS = ['/', '/daily-challenge', '/situations', '/task-packs', '/videoclub'] as const;

export type LocalizedPage = 'home' | 'daily-challenge' | 'situations' | 'task-packs' | 'videoclub' | 'legal' | 'privacy' | 'terms';

export function cleanPath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

export function isItalianPath(pathname: string): boolean {
  const clean = cleanPath(pathname);
  return clean === '/it' || clean.startsWith('/it/');
}

/** `/it` → `/`, `/it/daily-challenge` → `/daily-challenge`. Unprefixed paths stay as they are. */
export function stripLocalePrefix(pathname: string): string {
  const clean = cleanPath(pathname);
  if (clean === '/it') return '/';
  if (clean.startsWith('/it/')) return clean.slice(3) || '/';
  return clean;
}

export function italianPathFor(appPath: string): string {
  const clean = stripLocalePrefix(appPath);
  return clean === '/' ? '/it' : `/it${clean}`;
}

export function localizedPageFromPath(pathname: string): LocalizedPage | null {
  const app = stripLocalePrefix(pathname);
  if (app === '/') return 'home';
  if (app === '/daily-challenge') return 'daily-challenge';
  if (app === '/situations') return 'situations';
  if (app === '/task-packs' || /^\/task-packs\/[0-9a-f-]{36}$/i.test(app)) return 'task-packs';
  if (app === '/videoclub') return 'videoclub';
  if (app === '/legal') return 'legal';
  if (app === '/privacy') return 'privacy';
  if (app === '/terms') return 'terms';
  return null;
}

export function isLocalizedGuestPath(pathname: string): boolean {
  return localizedPageFromPath(pathname) !== null;
}

/** Unprefixed first-contact pages that stay Spanish, including the English videoclub guest page. */
export function isSpanishGuestPath(pathname: string): boolean {
  if (isItalianPath(pathname) || !isLocalizedGuestPath(pathname)) return false;
  const page = localizedPageFromPath(pathname);
  return page !== 'legal' && page !== 'privacy' && page !== 'terms';
}

export function spanishPathFor(page: LocalizedPage): string {
  if (page === 'home') return '/';
  return `/${page}`;
}

export function italianPathForPage(page: LocalizedPage): string {
  return italianPathFor(spanishPathFor(page));
}

export function readStoredUiLocale(): UiLocale | null {
  try {
    const value = localStorage.getItem(UI_LOCALE_KEY);
    return value === 'it' || value === 'es' ? value : null;
  } catch {
    return null;
  }
}

export function rememberUiLocale(locale: UiLocale) {
  try {
    localStorage.setItem(UI_LOCALE_KEY, locale);
  } catch {
    /* storage can be blocked */
  }
}

export function localeFromSearch(search: string): UiLocale | null {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const value = new URLSearchParams(raw).get('locale');
  return value === 'it' || value === 'es' ? value : null;
}

/**
 * Italian path wins, then `?locale=`, then the stored visit locale, else Spanish.
 * Onboarding uses this so a magic-link return still shows Italian after `/it`.
 */
export function resolveUiLocale(input: {
  pathname: string;
  search?: string;
  stored?: string | null;
}): UiLocale {
  if (isItalianPath(input.pathname)) return 'it';
  const fromSearch = localeFromSearch(input.search || '');
  if (fromSearch) return fromSearch;
  if (isSpanishGuestPath(input.pathname)) return 'es';
  if (input.stored === 'it' || input.stored === 'es') return input.stored;
  return 'es';
}

/**
 * `/it/*` stores `it`. Spanish guest pages store `es`.
 * A magic-link return may also carry `?locale=it` or `?locale=es`.
 */
export function persistVisitLocale(pathname: string, search = ''): UiLocale {
  const fromSearch = localeFromSearch(search);
  if (isItalianPath(pathname)) rememberUiLocale('it');
  else if (fromSearch === 'it') rememberUiLocale('it');
  else if (isSpanishGuestPath(pathname) || fromSearch === 'es') rememberUiLocale('es');
  return resolveUiLocale({
    pathname,
    search,
    stored: readStoredUiLocale(),
  });
}

export function currentUiLocale(): UiLocale {
  if (typeof window === 'undefined') return 'es';
  return resolveUiLocale({
    pathname: window.location.pathname,
    search: window.location.search,
    stored: readStoredUiLocale(),
  });
}

/** Stamp the first-contact locale on a magic-link return. English app boxes pass no locale. */
export function withLocaleReturnUrl(url: string, locale: UiLocale | 'en'): string {
  if (locale !== 'it' && locale !== 'es') return url;
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('locale')) parsed.searchParams.set('locale', locale);
    return parsed.toString();
  } catch {
    return url;
  }
}

/** Locale stamped by a sign-in box. English in-app boxes leave the return URL alone. */
export function signInReturnLocale(locale: UiLocale | 'en'): UiLocale | 'en' {
  return locale === 'it' || locale === 'es' ? locale : 'en';
}

/**
 * Only `/it/*` sign-in keeps Italian onboarding.
 * Any other sign-in box resets the stored locale to Spanish.
 */
export function rememberSignInLocale(locale: UiLocale | 'en'): UiLocale {
  const next: UiLocale = locale === 'it' ? 'it' : 'es';
  rememberUiLocale(next);
  return next;
}

export function legalHref(page: 'legal' | 'privacy' | 'terms', locale: UiLocale | 'en' = 'en'): string {
  return locale === 'it' ? `/it/${page}` : `/${page}`;
}

export function homeHref(locale: UiLocale): string {
  return locale === 'it' ? '/it' : '/';
}

export function videoclubHref(locale: UiLocale): string {
  return locale === 'it' ? '/it/videoclub' : '/videoclub';
}

