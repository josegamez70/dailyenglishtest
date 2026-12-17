import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { autoplayFailureMessage, clipStatusLabel, userPlayFailureMessage } from '../soundPlayback.ts';

test('blocked autoplay stays ready, and a real media error is an audio problem', () => {
  assert.equal(autoplayFailureMessage({ name: 'NotAllowedError' }, false), null);
  assert.equal(autoplayFailureMessage({ name: 'AbortError' }, false), null);
  assert.equal(autoplayFailureMessage(null, false), null);
  assert.equal(autoplayFailureMessage({ name: 'NotAllowedError' }, true), 'Could not play audio. Please try again.');
  assert.equal(userPlayFailureMessage(), 'Could not play audio. Please try again.');
  assert.equal(clipStatusLabel({ error: null, playing: false, elapsedMs: 0, durationMs: 12000 }), 'Ready');
  assert.equal(clipStatusLabel({ error: 'Could not play audio. Please try again.', playing: false, elapsedMs: 0, durationMs: 12000 }), 'Audio problem');
  assert.equal(clipStatusLabel({ error: null, playing: false, elapsedMs: 4000, durationMs: 12000 }), 'Paused');
  const box = readFileSync(new URL('../components/SoundBox.tsx', import.meta.url), 'utf8');
  assert.match(box, /autoplayFailureMessage/);
  assert.equal(box.includes('Press play to start'), false);
});

test('editorial dark keeps progress pills and saved badges readable', () => {
  const css = readFileSync(new URL('../editorial.css', import.meta.url), 'utf8');
  assert.match(css, /html\.editorial-dark \.progress-kind \{[^}]*background-color:\s*#0f172a/);
  assert.match(css, /html\.editorial-dark \.progress-kind \{[^}]*color:\s*#eef1f5/);
  assert.match(css, /html\.editorial-dark \.saved-kind-audio \{[^}]*color:\s*#e9d5ff/);
  assert.match(css, /html\.editorial-dark \.saved-kind-grammar \{[^}]*color:\s*#a7f3d0/);
  assert.match(css, /html\.editorial-dark \.saved-kind-reading \{[^}]*color:\s*#99f6e4/);
  const progress = readFileSync(new URL('../components/ProgressPage.tsx', import.meta.url), 'utf8');
  assert.match(progress, /progress-kind/);
  const saved = readFileSync(new URL('../components/SavedLessonsPage.tsx', import.meta.url), 'utf8');
  assert.match(saved, /saved-kind-audio/);
  assert.match(saved, /saved-kind-grammar/);
  assert.match(saved, /saved-kind-reading/);
});

test('tailwind is compiled at build time', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(html.includes('cdn.tailwindcss.com'), false);
  assert.equal(html.includes('tailwind.config'), false);
  const config = readFileSync(new URL('../tailwind.config.js', import.meta.url), 'utf8');
  assert.match(config, /darkMode:\s*'class'/);
  assert.match(config, /Fredoka One/);
  assert.match(config, /\.\/components\/\*\*/);
  assert.match(config, /\.\/App\.tsx/);
  assert.match(config, /\.\/index\.html/);
  const entry = readFileSync(new URL('../index.tsx', import.meta.url), 'utf8');
  assert.match(entry, /import '\.\/tailwind\.css'/);
});
