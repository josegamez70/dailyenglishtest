import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import {
  CONFIG_MASCOT_IDS,
  MASCOT_IDS,
  MASCOTS,
  challengeMascotId,
  configMascotId,
  isPerfectScore,
  loadingMascotId,
  mascotAlt,
  resultMascotId,
  sectionHeaderMascotId,
  speakerSlot,
  uniqueSpeakers,
} from '../mascot.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('all nine official Cassie mascot PNGs are in public/mascots', () => {
  assert.equal(MASCOT_IDS.length, 9);
  assert.equal(MASCOT_IDS.includes('cassie-grammar'), true);
  assert.equal(MASCOTS['cassie-grammar'].alt, 'Cassie con lápiz y libreta');
  assert.equal(MASCOTS['cassie-grammar'].width, 550);
  assert.equal(MASCOTS['cassie-grammar'].height, 768);
  assert.equal(MASCOTS['cassie-reading-dialogo'].alt, 'Cassie leyendo un diálogo');
  assert.equal(MASCOTS['cassie-reading-dialogo'].width, 734);
  assert.equal(MASCOTS['cassie-reading-dialogo'].height, 768);
  assert.equal(MASCOTS['cassie-listening-dialogo'].alt, 'Cassie escuchando un diálogo');
  assert.equal(MASCOTS['cassie-listening-dialogo'].width, 631);
  assert.equal(MASCOTS['cassie-listening-dialogo'].height, 768);
  const readingDialogo = readFileSync(new URL('../public/mascots/cassie-reading-dialogo.png', import.meta.url));
  const listeningDialogo = readFileSync(new URL('../public/mascots/cassie-listening-dialogo.png', import.meta.url));
  assert.equal(createHash('sha256').update(readingDialogo).digest('hex'), '21f942c25a76983311252489110f1f00d97e300edd58fc728d2f0216008ae962');
  assert.equal(createHash('sha256').update(listeningDialogo).digest('hex'), 'd463a2fe548a0e93ffea900d3b992106b6c2882ad5c36e65db39e99d68ef5ddc');
  assert.equal(readingDialogo.readUInt32BE(16), 734);
  assert.equal(readingDialogo.readUInt32BE(20), 768);
  assert.equal(listeningDialogo.readUInt32BE(16), 631);
  assert.equal(listeningDialogo.readUInt32BE(20), 768);
  for (const id of MASCOT_IDS) {
    const file = new URL(`../public/mascots/${id}.png`, import.meta.url);
    assert.equal(existsSync(file), true, id);
    assert.equal(MASCOTS[id].src, `/mascots/${id}.png`);
    assert.match(mascotAlt(id), /[A-Za-záéíóúñÁÉÍÓÚÑ]/);
    assert.equal(/@|username|http/i.test(mascotAlt(id)), false);
  }
  for (const leftover of [
    'ping-y-pong-saludo',
    'ping-y-pong-reading',
    'ping-y-pong-listening',
    'ping-y-pong-dialogo',
    'ping-y-pong-vocabulario',
    'ping-y-pong-celebracion-5-de-5',
    'ping-speaker-a',
    'pong-speaker-b',
    'ping-listening',
    'pong-listening',
  ]) {
    assert.equal(existsSync(new URL(`../public/mascots/${leftover}.png`, import.meta.url)), false, leftover);
  }
});

test('Mascot hides on error, uses Spanish alt, and respects lazy vs eager', () => {
  const component = read('../components/Mascot.tsx');
  assert.match(component, /onError=\{\(\) => setFailed\(true\)\}/);
  assert.match(component, /if \(failed\) return null/);
  assert.match(component, /alt=\{alt \?\? mascot\.alt\}/);
  assert.match(component, /loading=\{loading\}/);
  assert.match(component, /loading = 'lazy'/);
  assert.match(component, /decoding = 'async'/);
  assert.match(component, /key=\{id\}/);
  assert.match(component, /float \? 'mascot-float'/);
  assert.match(component, /object-fit|mascot-/);
  const css = read('../mascot.css');
  assert.match(css, /object-fit:\s*contain/);
  assert.match(css, /@keyframes mascot-float/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /\.mascot-float[\s\S]*animation:\s*none/);
  assert.match(css, /max-width:\s*160px/);
  assert.match(css, /width:\s*72px/);
  assert.match(css, /\.mascot-idle/);
  assert.match(css, /visibility:\s*hidden/);
});

test('create screen shows one mascot for Reading, Listening, or Dialogue', () => {
  assert.equal(configMascotId('reading', 'text'), 'cassie-reading');
  assert.equal(configMascotId('listening', 'text'), 'cassie-listening');
  assert.equal(configMascotId('reading', 'dialogue'), 'cassie-reading-dialogo');
  assert.equal(configMascotId('listening', 'dialogue'), 'cassie-listening-dialogo');
  assert.deepEqual([...CONFIG_MASCOT_IDS], [
    'cassie-reading',
    'cassie-listening',
    'cassie-reading-dialogo',
    'cassie-listening-dialogo',
  ]);
  const app = read('../App.tsx');
  assert.match(app, /configMascotId\(practiceType, contentFormat\)/);
  assert.match(app, /<ConfigMascot id=\{configMascotId\(practiceType, contentFormat\)\} size="sm" \/>/);
  assert.match(app, /<PixelArt src="\/icons\/practice_reading\.png"/);
  assert.match(app, /<PixelArt src="\/icons\/practice_listening\.png"/);
  assert.equal((app.match(/configMascotId\(practiceType, contentFormat\)/g) ?? []).length, 1);
  assert.equal((app.match(/configMascotId\(practiceType, 'dialogue'\)/g) ?? []).length, 2);
  const mascot = read('../components/Mascot.tsx');
  assert.match(mascot, /export function ConfigMascot/);
  assert.match(mascot, /new Image\(\)/);
  assert.match(mascot, /rel = 'preload'/);
  assert.match(mascot, /loading="eager"/);
  assert.match(mascot, /decoding="sync"/);
  assert.match(mascot, /CONFIG_MASCOT_IDS\.map/);
  assert.match(mascot, /mascot-idle/);
  assert.equal(mascot.includes('opacity: 0'), false);
});

test('loading uses Cassie listening only while a listening exercise is generated', () => {
  assert.equal(loadingMascotId('listening'), 'cassie-listening');
  assert.equal(loadingMascotId('reading'), 'cassie-vocabulario');
  assert.equal(loadingMascotId(null), 'cassie-vocabulario');
  assert.equal(loadingMascotId('listening', 'text'), 'cassie-listening');
  assert.equal(loadingMascotId('reading', 'text'), 'cassie-vocabulario');
  assert.equal(loadingMascotId('reading', 'dialogue'), 'cassie-reading-dialogo');
  assert.equal(loadingMascotId('listening', 'dialogue'), 'cassie-listening-dialogo');
  const loader = read('../components/Loader.tsx');
  assert.match(loader, /loadingMascotId\(practiceType, format\)/);
  assert.match(loader, /float/);
  const app = read('../App.tsx');
  assert.match(app, /practiceType=\{practiceType\}/);
  assert.match(app, /format=\{contentFormat\}/);
});

test('perfect 5\/5 or 100% uses the celebration pose and lower scores never do', () => {
  assert.equal(isPerfectScore(5, 5), true);
  assert.equal(isPerfectScore(4, 5), false);
  assert.equal(isPerfectScore(10, 10, 100), true);
  assert.equal(isPerfectScore(9, 10, 90), false);
  assert.equal(resultMascotId(5, 5), 'cassie-celebracion-5-de-5');
  assert.equal(resultMascotId(4, 5), 'cassie-vocabulario');
  assert.equal(resultMascotId(0, 5, 0), 'cassie-vocabulario');
  assert.notEqual(resultMascotId(3, 5, 60), 'cassie-celebracion-5-de-5');
  const complete = read('../components/ExerciseComplete.tsx');
  assert.match(complete, /resultMascotId\(score, total\)/);
});

test('Daily Challenge greets with Cassie and celebrates only a perfect result', () => {
  assert.equal(challengeMascotId(null), 'cassie-saludo');
  assert.equal(challengeMascotId({ correct: 19, total: 19, percent: 100 }), 'cassie-celebracion-5-de-5');
  assert.equal(challengeMascotId({ correct: 15, total: 19, percent: 79 }), 'cassie-vocabulario');
  assert.notEqual(challengeMascotId({ correct: 18, total: 19, percent: 95 }), 'cassie-celebracion-5-de-5');
  const page = read('../components/DailyChallengePage.tsx');
  assert.match(page, /challengeMascotId/);
  assert.match(page, /ChallengeHeading/);
});

test('dialogue speakers use distinct colours for A and B without mascot avatars', () => {
  const speakers = uniqueSpeakers([
    { speaker: 'Anna' },
    { speaker: 'James' },
    { speaker: 'Anna' },
  ]);
  assert.deepEqual(speakers, ['Anna', 'James']);
  assert.equal(speakerSlot('Anna', speakers), 'a');
  assert.equal(speakerSlot('James', speakers), 'b');
  const lines = read('../components/DialogueLines.tsx');
  assert.match(lines, /dialogue-turn-\$\{slot\}/);
  assert.equal(lines.includes('Mascot'), false);
  assert.equal(/ping|pong/i.test(lines), false);
  const css = read('../mascot.css');
  assert.match(css, /\.dialogue-turn-a/);
  assert.match(css, /\.dialogue-turn-b/);
  assert.match(css, /html\.editorial-dark \.dialogue-turn-a/);
  assert.match(css, /html\.editorial-dark \.dialogue-turn-b/);
  assert.match(css, /html\[data-theme="retro95"\] \.dialogue-turn-a/);
  assert.match(css, /html\[data-theme="retro95"\] \.dialogue-turn-b/);
});

test('home, vocabulary, and shared exercise pages place the specified mascots', () => {
  assert.match(read('../components/Landing.tsx'), /cassie-saludo/);
  assert.match(read('../components/Landing.tsx'), /loading="eager"/);
  assert.match(read('../components/VocabularyPage.tsx'), /cassie-vocabulario/);
  assert.equal(read('../components/VocabularyPage.tsx').includes('cassie-grammar'), false);
  assert.match(read('../components/SharePage.tsx'), /cassie-saludo/);
  assert.match(read('../components/SharePage.tsx'), /loading="eager"/);
  assert.match(read('../components/GuestLandings.tsx'), /cassie-saludo/);
  assert.match(read('../App.tsx'), /configMascotId\(practiceType, 'dialogue'\)/);
  assert.equal(read('../App.tsx').includes('cassie-dialogo'), false);
  assert.equal(read('../App.tsx').includes('ping-y-pong'), false);
  assert.match(read('../components/DailyChallengePage.tsx'), /cassie-listening-dialogo/);
  assert.equal(read('../components/DailyChallengePage.tsx').includes('cassie-dialogo'), false);
  assert.equal(read('../components/DailyChallengePage.tsx').includes('ping-y-pong'), false);
});

test('Grammar, Task packs, Situations, and VHS headers use the specified Cassie poses', () => {
  assert.equal(sectionHeaderMascotId('grammar'), 'cassie-grammar');
  assert.equal(sectionHeaderMascotId('task-packs'), 'cassie-saludo');
  assert.equal(sectionHeaderMascotId('situations'), 'cassie-dialogo');
  assert.equal(sectionHeaderMascotId('videoclub'), 'cassie-listening');
  const grammar = read('../components/GrammarPage.tsx');
  const packs = read('../components/TasksPage.tsx');
  const situations = read('../components/SituationsPrototype.tsx');
  const vhs = read('../components/VideoclubPage.tsx');
  assert.match(grammar, /sectionHeaderMascotId\('grammar'\)/);
  assert.match(grammar, /loading="eager"/);
  assert.match(grammar, /!busy && <Mascot id=\{sectionHeaderMascotId\('grammar'\)\}/);
  assert.match(packs, /sectionHeaderMascotId\('task-packs'\)/);
  assert.match(packs, /loading="eager"/);
  assert.match(situations, /sectionHeaderMascotId\('situations'\)/);
  assert.match(situations, /loading="eager"/);
  assert.match(vhs, /sectionHeaderMascotId\('videoclub'\)/);
  assert.match(vhs, /loading="eager"/);
  assert.equal(read('../components/SituationBriefing.tsx').includes('Mascot'), false);
});

test('Grammar loading floats Cassie grammar, and result screens celebrate only 100%', () => {
  assert.equal(loadingMascotId('grammar'), 'cassie-grammar');
  assert.equal(resultMascotId(6, 6), 'cassie-celebracion-5-de-5');
  assert.equal(resultMascotId(5, 6), 'cassie-vocabulario');
  assert.notEqual(resultMascotId(5, 6, 83), 'cassie-celebracion-5-de-5');
  const grammar = read('../components/GrammarPage.tsx');
  assert.match(grammar, /practiceType="grammar"/);
  assert.match(grammar, /resultMascotId\(score, grades\.length, percentage\)/);
  assert.match(grammar, /!celebrate &&/);
  const loader = read('../components/Loader.tsx');
  assert.match(loader, /float/);
  const complete = read('../components/ExerciseComplete.tsx');
  assert.match(complete, /resultMascotId\(score, total\)/);
  const adventure = read('../components/SituationAdventure.tsx');
  assert.match(adventure, /resultMascotId\(score\.quizScore, score\.quizTotal, score\.percent\)/);
  assert.match(adventure, /resultEncouragement\(score\.quizScore, score\.quizTotal, score\.percent\)/);
  const vhs = read('../components/VideoclubPage.tsx');
  assert.match(vhs, /resultMascotId\(finalScore, total\)/);
  assert.match(vhs, /resultEncouragement\(finalScore, total\)/);
  const packs = read('../components/TasksPage.tsx');
  assert.equal(packs.includes('cassie-celebracion-5-de-5'), false);
  assert.equal(packs.includes('resultMascotId'), false);
});
