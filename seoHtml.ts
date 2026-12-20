import { seoCanonical, type SeoPage } from './data/seoPages.ts';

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

export function seoJsonLd(page: SeoPage): string {
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name: page.h1,
      description: page.description,
      url: seoCanonical(page),
      inLanguage: 'es',
      learningResourceType: page.kind === 'listening' ? 'Listening practice' : page.kind === 'reading' ? 'Reading practice' : 'Vocabulary practice',
      educationalLevel: page.level,
      isAccessibleForFree: true,
      provider: { '@type': 'Organization', name: 'Daily English Test', url: 'https://dailyenglishtest.es/' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    },
  ];
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

export function seoFallbackHtml(page: SeoPage): string {
  const questions = page.questions.map((question, index) => (
    `<li><p>${escapeHtml(question.prompt)}</p><ol type="A">${question.options.map((option) => `<li>${escapeHtml(option)}</li>`).join('')}</ol></li>`
  )).join('');
  const words = page.words.map((word) => `<li><strong>${escapeHtml(word.term)}</strong>: ${escapeHtml(word.meaning)} (${escapeHtml(word.spanish)})</li>`).join('');
  const faqs = page.faqs.map((faq) => `<section><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></section>`).join('');
  const body = page.transcript || page.passage || '';
  return [
    '<main>',
    `<h1>${escapeHtml(page.h1)}</h1>`,
    `<p>${escapeHtml(page.intro)}</p>`,
    `<p>${escapeHtml(page.overview)}</p>`,
    body ? `<article><p>${escapeHtml(body)}</p></article>` : '',
    `<h2>Preguntas</h2><ol>${questions}</ol>`,
    `<h2>Vocabulario</h2><ul>${words}</ul>`,
    `<h2>Preguntas frecuentes</h2>${faqs}`,
    '</main>',
  ].join('');
}

/** Rewrite the shared SPA shell so crawlers see this page's Spanish HTML. */
export function rewriteSeoHtml(html: string, page: SeoPage): string {
  const canonical = seoCanonical(page);
  let next = html.replace(/<html\b[^>]*>/i, '<html lang="es" translate="no" class="notranslate">');
  next = replaceTag(next, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(page.title)}</title>`);
  next = replaceTag(next, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtml(page.description)}" />`);
  next = replaceTag(next, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${canonical}" />`);
  next = replaceTag(next, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtml(page.title)}" />`);
  next = replaceTag(next, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtml(page.description)}" />`);
  next = replaceTag(next, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${canonical}" />`);
  next = replaceTag(next, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`);
  next = replaceTag(next, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`);
  if (!next.includes('application/ld+json" data-seo-page')) {
    next = next.replace('</head>', `${seoJsonLd(page).replace('<script ', '<script data-seo-page ')}\n</head>`);
  }
  next = next.replace(/<div id="root"[^>]*>\s*<\/div>/i, `<div id="root" class="notranslate" translate="no">${seoFallbackHtml(page)}</div>`);
  return next;
}
