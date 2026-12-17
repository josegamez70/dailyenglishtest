import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { externalDictionaryWord } from '../dictionary.ts';
import { shareProfileLoad } from '../profileLoad.ts';

test('the dictionary request is only a single plain word', () => {
  assert.equal(externalDictionaryWord('tease'), 'tease');
  assert.equal(externalDictionaryWord('Wake'), 'wake');
  assert.equal(externalDictionaryWord('wake up'), null);
  assert.equal(externalDictionaryWord("person's"), null);
  assert.equal(externalDictionaryWord('get dressed'), null);
  assert.equal(externalDictionaryWord('a'), null);
  const pronounce = readFileSync(new URL('../pronounce.ts', import.meta.url), 'utf8');
  assert.match(pronounce, /externalDictionaryWord\(term\)/);
  const search = readFileSync(new URL('../dictionary.ts', import.meta.url), 'utf8');
  const body = search.slice(search.indexOf('export async function defineSearchText'));
  assert.match(body, /if \(!externalDictionaryWord\(term\)\)/);
});

test('profile reads collapse to one request per load', async () => {
  let calls = 0;
  const first = shareProfileLoad('user-1', false, async () => { calls += 1; });
  const second = shareProfileLoad('user-1', false, async () => { calls += 1; });
  await Promise.all([first, second]);
  assert.equal(calls, 1);
  await shareProfileLoad('user-1', true, async () => { calls += 1; });
  assert.equal(calls, 2);
});

test('non-admins do not get a 403 from share totals', () => {
  const api = readFileSync(new URL('../api/share-open-stats.ts', import.meta.url), 'utf8');
  assert.match(api, /admin: false/);
  assert.equal(api.includes("code: 'not_admin'"), false);
  const client = readFileSync(new URL('../components/ShareOpenStats.tsx', import.meta.url), 'utf8');
  assert.match(client, /body\.admin !== true/);
});

test('progress copy is English and the unknown route has a branded page', () => {
  const progress = readFileSync(new URL('../components/ProgressPage.tsx', import.meta.url), 'utf8');
  assert.match(progress, /My progress/);
  assert.match(progress, /Tests taken/);
  assert.match(progress, /Day streak/);
  assert.match(progress, /Best score/);
  assert.equal(progress.includes('Mi progreso'), false);
  const missing = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8');
  assert.match(missing, /Daily English Test/);
  assert.match(missing, /href="\/"/);
  const manifest = readFileSync(new URL('../public/site.webmanifest', import.meta.url), 'utf8');
  assert.match(manifest, /"short_name": "DET"/);
  assert.match(manifest, /"theme_color": "#1e40af"/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /rel="manifest"/);
  const retro = readFileSync(new URL('../retro95.css', import.meta.url), 'utf8');
  assert.match(retro, /text-slate-500[\s\S]*color:\s*#1e293b/);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const form = readFileSync(new URL('../components/Configurator.tsx', import.meta.url), 'utf8');
  assert.match(app, /Practice English/);
  assert.match(form, /id="practice-level"/);
  assert.match(form, /htmlFor=\{id\}/);
  assert.match(app, /lazy\(/);
});
