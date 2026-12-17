import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('editorial dark gives answer feedback a dark surface and light text', () => {
  const css = readFileSync(new URL('../editorial.css', import.meta.url), 'utf8');
  const dark = css.slice(css.indexOf('Answer and feedback tints'));
  assert.match(dark, /html\.editorial-dark \.bg-green-50/);
  assert.match(dark, /html\.editorial-dark \.bg-red-50/);
  assert.match(dark, /background-color:\s*#0f2e22 !important/);
  assert.match(dark, /color:\s*#eef1f5 !important/);
  assert.match(dark, /border-color:\s*#34d399 !important/);
  assert.match(dark, /background-color:\s*#33151b !important/);
  assert.match(dark, /color:\s*#fff1f2 !important/);
  assert.match(dark, /border-color:\s*#fb7185 !important/);
  assert.match(dark, /html\.editorial-dark \.why-es/);
  assert.match(dark, /background-color:\s*#101828 !important/);
  const light = css.slice(0, css.indexOf('html.editorial-dark {'));
  assert.equal(light.includes('#0f2e22'), false);
  assert.equal(light.includes('#33151b'), false);
  const retro = readFileSync(new URL('../retro95.css', import.meta.url), 'utf8');
  assert.equal(retro.includes('#0f2e22'), false);
  const why = readFileSync(new URL('../components/SpanishWhy.tsx', import.meta.url), 'utf8');
  assert.match(why, /why-es/);
  assert.match(why, /Ver en español/);
});
