import { PAGE_META } from './firstContactCopy.ts';
import {
  SITE_ORIGIN,
  italianPathForPage,
  localizedPageFromPath,
  spanishPathFor,
  type LocalizedPage,
  type UiLocale,
} from './locale.ts';

function upsertMeta(selector: string, create: () => HTMLMetaElement, content: string) {
  let node = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!node) {
    node = create();
    document.head.appendChild(node);
  }
  node.setAttribute('content', content);
}

function upsertLink(rel: string, extra: Record<string, string>, href: string) {
  const keys = Object.entries(extra).map(([key, value]) => `[${key}="${value}"]`).join('');
  let node = document.head.querySelector(`link[rel="${rel}"]${keys}`) as HTMLLinkElement | null;
  if (!node) {
    node = document.createElement('link');
    node.setAttribute('rel', rel);
    for (const [key, value] of Object.entries(extra)) node.setAttribute(key, value);
    document.head.appendChild(node);
  }
  node.setAttribute('href', href);
}

function setHreflang(page: LocalizedPage) {
  const originalHref = `${SITE_ORIGIN}${spanishPathFor(page)}`;
  const itHref = `${SITE_ORIGIN}${italianPathForPage(page)}`;
  const originalLang = page === 'legal' || page === 'privacy' || page === 'terms' ? 'en' : 'es';
  upsertLink('alternate', { hreflang: originalLang }, originalHref);
  upsertLink('alternate', { hreflang: 'it' }, itHref);
  upsertLink('alternate', { hreflang: 'x-default' }, originalHref);
}

/** Italian pages get title, description, og:locale and hreflang. Spanish localized pages get hreflang only. */
export function applyLocaleHead(locale: UiLocale, pathname: string) {
  const page = localizedPageFromPath(pathname);
  if (!page) return;
  setHreflang(page);
  if (locale !== 'it' && page !== 'legal' && page !== 'privacy' && page !== 'terms') return;
  if (locale !== 'it') return;
  const meta = PAGE_META.it[page];
  document.documentElement.lang = 'it';
  document.title = meta.title;
  upsertMeta('meta[name="description"]', () => {
    const node = document.createElement('meta');
    node.setAttribute('name', 'description');
    return node;
  }, meta.description);
  upsertMeta('meta[property="og:title"]', () => {
    const node = document.createElement('meta');
    node.setAttribute('property', 'og:title');
    return node;
  }, meta.title);
  upsertMeta('meta[property="og:description"]', () => {
    const node = document.createElement('meta');
    node.setAttribute('property', 'og:description');
    return node;
  }, meta.description);
  upsertMeta('meta[property="og:locale"]', () => {
    const node = document.createElement('meta');
    node.setAttribute('property', 'og:locale');
    return node;
  }, 'it_IT');
  upsertMeta('meta[property="og:url"]', () => {
    const node = document.createElement('meta');
    node.setAttribute('property', 'og:url');
    return node;
  }, `${SITE_ORIGIN}${italianPathForPage(page)}`);
  upsertLink('canonical', {}, `${SITE_ORIGIN}${italianPathForPage(page)}`);
}
