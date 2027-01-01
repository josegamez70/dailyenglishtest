import { stripLocalePrefix } from './locale.ts';

/** App pages a sign-in link may return to. The home page is not stored. */
export const APP_RETURN_PATHS = new Set([
  '/task-packs',
  '/daily-challenge',
  '/situations',
  '/tasks',
  '/grammar',
  '/saved',
  '/vocabulary',
  '/progress',
  '/profile',
  '/academy',
  '/join',
]);

const TASK_PACK_PATH = /^\/task-packs\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

function appPathname(path: string): string {
  return stripLocalePrefix(returnPathname(path));
}

/** Path without query or hash, so /profile#daily-email still counts as /profile. */
export function returnPathname(value: string): string {
  const noHash = value.split('#')[0] ?? '';
  const noQuery = noHash.split('?')[0] ?? '';
  return noQuery.replace(/\/+$/, '') || '/';
}

/** The magic-link target is the page the person already opened, including a Profile hash. */
export function signInReturnUrl(location: { origin: string; pathname: string; search: string; hash?: string }): string {
  const hash = location.hash && location.hash !== '#' ? location.hash : '';
  return `${location.origin}${location.pathname}${location.search}${hash}`;
}

export function taskPackIdFromPath(path: string): string | null {
  const clean = appPathname(path);
  return clean.match(TASK_PACK_PATH)?.[1] ?? null;
}

export function isTaskPacksPath(path: string): boolean {
  const clean = appPathname(path);
  return clean === '/task-packs' || taskPackIdFromPath(path) !== null;
}

export function isAppReturnPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('://')) return false;
  const clean = appPathname(path);
  return APP_RETURN_PATHS.has(clean) || taskPackIdFromPath(path) !== null;
}

/** After sign-in, open the stored page when this tab landed somewhere else. */
export function returnPathAfterSignIn(stored: string | null, current: string): string | null {
  if (!stored || !isAppReturnPath(stored)) return null;
  const storedPath = returnPathname(stored);
  const currentPath = returnPathname(current);
  if (storedPath === currentPath) return stored === currentPath || stored === current ? null : stored;
  return stored;
}

/** Keep query and hash so a daily-email deep link survives sign-in. */
export function storedReturnTarget(location: { pathname: string; search: string; hash: string }): string {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  return `${path}${location.search}${location.hash && location.hash !== '#' ? location.hash : ''}`;
}
