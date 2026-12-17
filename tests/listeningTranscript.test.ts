import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('listening transcript uses the reading story classes and sits outside the player', () => {
  const app = read('../App.tsx');
  const story = 'lesson-copy mt-6 block whitespace-pre-wrap leading-relaxed text-slate-900 dark:text-slate-50';
  assert.equal(app.split(story).length >= 3, true);
  assert.equal(app.includes('sound-transcript'), false);
  const player = app.slice(app.lastIndexOf('<div className="sound-box">'), app.indexOf('const renderDialogueLines'));
  assert.match(player, /<\/div>\s*\{showTranscript && renderTranscriptText\(\)\}/);
  assert.equal(player.slice(0, player.lastIndexOf('</div>')).includes('renderTranscriptText'), false);
  assert.match(player, /className="sound-pill"/);

  const sound = read('../soundBox.css');
  assert.equal(sound.includes('.sound-transcript'), false);
  assert.match(sound, /\.sound-pill[\s\S]*min-height:\s*44px/);

  const box = read('../components/SoundBox.tsx');
  assert.equal(box.includes('sound-transcript'), false);
  assert.match(box, /data-audio="transcript"/);

  const share = read('../components/SharePage.tsx');
  const passage = 'whitespace-pre-wrap text-lg leading-relaxed';
  assert.equal(share.split(passage).length >= 3, true);
  assert.match(share, /<p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed">\{text\}<\/p>/);

  const challenge = read('../components/DailyChallengePage.tsx');
  const daily = 'mt-3 whitespace-pre-wrap text-base';
  assert.equal(challenge.split(daily).length >= 3, true);
  assert.match(challenge, /retro \? <audio/);

  const sharedChallenge = read('../components/ChallengeSharePlay.tsx');
  assert.equal(sharedChallenge.split(passage).length >= 3, true);
  assert.match(sharedChallenge, /<audio className="mt-3 w-full" controls/);
});

test('listening player buttons use semantic colors outside Retro 95', () => {
  const sound = read('../soundBox.css');
  assert.match(sound, /data-audio="play"[\s\S]*background-color:\s*#15803d/);
  assert.match(sound, /data-audio="pause"[\s\S]*background-color:\s*#b45309/);
  assert.match(sound, /data-audio="stop"[\s\S]*background-color:\s*#dc2626/);
  assert.match(sound, /data-audio="slower"\]\[aria-pressed="true"\][\s\S]*background-color:\s*#92400e/);
  assert.match(sound, /data-audio="transcript"[\s\S]*background-color:\s*#eef1f5[\s\S]*color:\s*#13203f/);
  assert.match(sound, /html:not\(\[data-theme="retro95"\]\)/);
  const retro = read('../retro95.css');
  assert.match(retro, /button\[data-audio="play"\][\s\S]*#008000/);
  assert.match(retro, /button\[data-audio="slower"\][\s\S]*#008080/);
  assert.match(retro, /button\[data-audio="stop"\][\s\S]*#c00000/);
  assert.match(retro, /button\[data-audio="transcript"\][\s\S]*#ffff00/);
  const app = read('../App.tsx');
  assert.match(app, /data-audio=\{isPaused \? 'play' : 'pause'\}/);
  assert.match(app, /bg-green-700 hover:bg-green-800/);
});
