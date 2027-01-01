import { PAGE_META } from './firstContactCopy.ts';
import {
  SITE_ORIGIN,
  italianPathForPage,
  isItalianPath,
  localizedPageFromPath,
  spanishPathFor,
  type LocalizedPage,
} from './locale.ts';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function replaceTag(html: string, pattern: RegExp, replacement: string): string {
  return pattern.test(html) ? html.replace(pattern, replacement) : html;
}

function originalHreflang(page: LocalizedPage): 'en' | 'es' {
  return page === 'legal' || page === 'privacy' || page === 'terms' ? 'en' : 'es';
}

function hreflangTags(page: LocalizedPage): string {
  const originalHref = `${SITE_ORIGIN}${spanishPathFor(page)}`;
  const itHref = `${SITE_ORIGIN}${italianPathForPage(page)}`;
  return [
    `<link rel="alternate" hreflang="${originalHreflang(page)}" href="${originalHref}" />`,
    `<link rel="alternate" hreflang="it" href="${itHref}" />`,
    `<link rel="alternate" hreflang="x-default" href="${originalHref}" />`,
  ].join('\n    ');
}

/** Rewrite the shared SPA shell so crawlers see Italian title, description, og locale and hreflang. */
export function rewriteItalianHtml(html: string, pathname: string): string {
  if (!isItalianPath(pathname)) return html;
  const page = localizedPageFromPath(pathname);
  if (!page) return html;
  const meta = PAGE_META.it[page];
  const canonical = `${SITE_ORIGIN}${italianPathForPage(page)}`;
  let next = html.replace(/<html\b[^>]*>/i, '<html lang="it" translate="no" class="notranslate">');
  next = replaceTag(next, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
  next = replaceTag(next, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtml(meta.description)}" />`);
  next = replaceTag(next, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${canonical}" />`);
  next = replaceTag(next, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtml(meta.title)}" />`);
  next = replaceTag(next, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtml(meta.description)}" />`);
  next = replaceTag(next, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${canonical}" />`);
  next = replaceTag(next, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`);
  next = replaceTag(next, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`);
  if (!next.includes('property="og:locale"')) {
    next = next.replace('</head>', `    <meta property="og:locale" content="it_IT" />\n    ${hreflangTags(page)}\n</head>`);
  }
  return next;
}
