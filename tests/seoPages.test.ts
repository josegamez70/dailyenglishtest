import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEO_PAGES, seoCanonical, seoSlugFromPath, spokenWordCount } from '../data/seoPages.ts';
import { rewriteSeoHtml, seoFallbackHtml, seoJsonLd } from '../seoHtml.ts';
import { answerIndex, shuffleChoices } from '../vhsChoices.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the three SEO pages are registered for guests and crawlers', () => {
  assert.deepEqual(SEO_PAGES.map((page) => page.slug), ['listening-b2', 'reading-c1', 'vocabulario-b2-entrevista']);
  const app = read('../App.tsx');
  const toml = read('../netlify.toml');
  const sitemap = read('../public/sitemap.xml');
  for (const page of SEO_PAGES) {
    assert.equal(seoSlugFromPath(page.path), page.slug);
    assert.equal(seoSlugFromPath(`${page.path}/`), page.slug);
    assert.match(app, new RegExp(page.path));
    assert.match(toml, new RegExp(`path = "${page.path}"`));
    assert.match(toml, new RegExp(`from = "${page.path}"`));
    assert.match(toml, new RegExp(`from = "${page.path}/"`));
    assert.match(sitemap, new RegExp(`https://dailyenglishtest.es${page.path}`));
  }
  assert.match(sitemap, /https:\/\/dailyenglishtest.es\/videoclub/);
  assert.match(app, /seoSlugFromPath\(routePath\)/);
  assert.match(app, /captureSignupSource/);
});

test('each SEO page has unique Spanish metadata and valid practice data', () => {
  const titles = new Set(SEO_PAGES.map((page) => page.title));
  const descriptions = new Set(SEO_PAGES.map((page) => page.description));
  assert.equal(titles.size, 3);
  assert.equal(descriptions.size, 3);
  const listening = SEO_PAGES[0];
  const reading = SEO_PAGES[1];
  assert.equal(spokenWordCount(listening.transcript || '') >= 140 && spokenWordCount(listening.transcript || '') <= 180, true);
  assert.equal(spokenWordCount(reading.passage || '') >= 260 && spokenWordCount(reading.passage || '') <= 320, true);
  for (const page of SEO_PAGES) {
    assert.match(page.title, /inglés/);
    assert.equal(seoCanonical(page), `https://dailyenglishtest.es${page.path}`);
    assert.equal(page.questions.length >= 5, true, page.slug);
    assert.equal(page.faqs.length >= 3, true, page.slug);
    const json = seoJsonLd(page);
    assert.match(json, /FAQPage/);
    assert.match(json, /LearningResource/);
    for (const question of page.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(question.options[question.answer]?.length > 0, true, question.prompt);
      assert.equal(question.why.length > 8, true, question.prompt);
    }
    for (const word of page.words) {
      const count = word.meaning.split(/\s+/).filter(Boolean).length;
      assert.equal(count >= 5 && count <= 12, true, `${word.term}: ${word.meaning}`);
      assert.equal(word.spanish.length > 0, true, word.term);
    }
    const slots = new Set(page.questions.map((question, index) => {
      const options = shuffleChoices(question.options, `${page.slug}-${index}`);
      return answerIndex(options, question.options[question.answer]);
    }));
    assert.equal(slots.size >= 2, true, page.slug);
  }
  assert.equal(SEO_PAGES[2].words.length, 8);
  assert.equal(SEO_PAGES[2].questions.length, 6);
});

test('the SEO HTML rewrite gives crawlers a Spanish page before React runs', () => {
  const shell = read('../index.html');
  const page = SEO_PAGES[0];
  const html = rewriteSeoHtml(shell, page);
  assert.match(html, /<html lang="es"/);
  assert.match(html, new RegExp(`<title>${page.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</title>`));
  assert.match(html, /<link rel="canonical" href="https:\/\/dailyenglishtest.es\/listening-b2"/);
  assert.match(html, /property="og:url" content="https:\/\/dailyenglishtest.es\/listening-b2"/);
  assert.match(html, /FAQPage/);
  assert.match(html, /LearningResource/);
  const root = html.match(/<div id="root"[^>]*>([\s\S]*?)<\/div>/);
  assert.equal(Boolean(root?.[1]?.includes(page.h1)), true);
  assert.equal(seoFallbackHtml(page).includes('Preguntas frecuentes'), true);
  assert.equal(html.includes('rel="canonical" href="https://dailyenglishtest.es/"'), false);
  const edge = read('../netlify/edge-functions/seo-pages.ts');
  assert.match(edge, /context\.next\(\)/);
  assert.match(edge, /rewriteSeoHtml/);
  const api = read('../api/seo-listening-audio.ts');
  assert.match(api, /seoPageBySlug/);
  assert.match(api, /audio\/mpeg/);
  assert.equal(api.includes('auth_required'), false);
  assert.match(api, /body.text != null/);
});

test('SEO page copy does not repeat the disclaimer or mention unlimited practice', () => {
  const catalog = read('../data/seoPages.ts');
  const page = read('../components/SeoPracticePage.tsx');
  assert.equal(/ilimitad/i.test(catalog), false);
  assert.equal(/ilimitad/i.test(page), false);
  assert.equal(page.includes('Material de práctica de nivel'), false);
  for (const item of SEO_PAGES) {
    const disclaimerCount = `${item.intro}`.split('examen oficial').length - 1;
    assert.equal(disclaimerCount, 1, item.slug);
  }
  assert.match(catalog, /¿Cuántos ejercicios puedo hacer gratis al día\?/);
});
