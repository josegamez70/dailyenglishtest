import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shareLevelBadge, shareMissDrafts, shareMissLabels } from '../shareGuest.ts';
import { storeFirstTouch, touchFromLocation, type SignupTouch } from '../signupSource.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('a shared exercise shows its CEFR level and keeps the first share visit', () => {
  assert.equal(shareLevelBadge('beginner'), 'Nivel B1');
  assert.equal(shareLevelBadge('intermediate'), 'Nivel B2');
  assert.equal(shareLevelBadge('C1'), 'Nivel C1');
  assert.equal(shareLevelBadge(''), '');
  const memory = new Map<string, string>();
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
  };
  const share = touchFromLocation({
    href: 'https://dailyenglishtest.es/s/abc2345?s=abc2345&c=wa',
    referrer: '',
  });
  storeFirstTouch(storage, share);
  const home = touchFromLocation({ href: 'https://dailyenglishtest.es/#sign-in', referrer: 'https://dailyenglishtest.es/s/abc2345?s=abc2345&c=wa' });
  const kept = storeFirstTouch(storage, home);
  assert.equal(kept.shareCode, 'abc2345');
  assert.match(kept.landingPath, /s=abc2345/);
  assert.match(kept.landingPath, /c=wa/);
  const page = read('../components/SharePage.tsx');
  const offer = read('../components/ShareConvert.tsx');
  assert.match(page, /ShareLevelBadge/);
  assert.match(page, /ShareCreateCta/);
  assert.match(page, /ShareGuestOffer/);
  assert.match(offer, /Crea el tuyo: elige nivel y tema/);
  assert.match(offer, /Has fallado estas palabras/);
  assert.match(offer, /¡Pleno!/);
  assert.match(page, /signedIn \?/);
  assert.match(read('../components/ChallengeSharePlay.tsx'), /ShareLevelBadge/);
  assert.match(read('../signupSourceSave.ts'), /kind: 'signup'/);
});

test('missed share chips come from the real answers, and a perfect score has none', () => {
  const items = [
    { correct: false, term: 'attainable', answer: 'possible to achieve', explanation: 'It can be reached.', prompt: 'What does attainable mean?' },
    { correct: false, term: 'attainable', answer: 'possible to achieve', explanation: 'Same word.', prompt: 'Again' },
    { correct: true, term: 'kept', answer: 'kept', explanation: 'Right.', prompt: 'Right one' },
    { correct: false, keyword: 'look after', answer: 'Please look after the children.', explanation: 'Take care of them.', prompt: 'Please _____ the children.' },
    { correct: false, answer: 'She had already left before the train arrived at the station.', explanation: 'The action was finished.', prompt: 'Choose the sentence.' },
  ];
  assert.deepEqual(shareMissLabels(items), [
    'attainable',
    'look after',
    'She had already left before the train arrived…',
  ]);
  const drafts = shareMissDrafts(items, { sourceType: 'reading', lessonTitle: 'A story', topic: 'travel', level: 'B1' });
  assert.equal(drafts.length, 3);
  assert.equal(drafts[0].term, 'attainable');
  assert.equal(drafts[0].meaning, 'It can be reached.');
  assert.equal(drafts[0].level, 'B1');
  assert.equal(shareMissLabels([{ correct: true, answer: 'yes', explanation: '', prompt: 'Q' }]).length, 0);
  const touch: SignupTouch = {
    v: 1,
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
    referrerHost: '',
    landingPath: '/s/abc2345?s=abc2345&c=link',
    shareCode: 'abc2345',
    shareKind: 'exercise',
  };
  assert.equal(touch.shareCode, 'abc2345');
});
