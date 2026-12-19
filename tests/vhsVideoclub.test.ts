import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VHS_TAPES, dialogueText, gappedLine, tapesForLevel } from '../data/vhsTapes.ts';
import { markVhsSeen, readVhsProgress, stampLabel, VHS_PROGRESS_KEY } from '../vhsProgress.ts';
import { cueFromDurations, elapsedFromCue, formatVhsClock, rewindMs, tapeDurationMs, turnIndexAt } from '../vhsPlayback.ts';
import { resolveVhsAudioLine, vhsLineSsml, vhsVoiceForTurn } from '../vhsTapeAudio.ts';
import { AZURE_VOICE_FEMALE, AZURE_VOICE_MALE } from '../azureSpeech.ts';
import { answerIndex, shuffleChoices } from '../vhsChoices.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the shelf has two tapes at each level', () => {
  assert.equal(VHS_TAPES.length, 6);
  assert.deepEqual(VHS_TAPES.map((tape) => tape.title), [
    'Last Boarding Call',
    'Coffee Shop Mix-Up',
    'Midnight Payphone',
    'The Missing Briefcase',
    'Neon Diner 1994',
    'Boardroom Twist',
  ]);
  for (const level of ['B1', 'B2', 'C1'] as const) {
    assert.equal(tapesForLevel(level).length, 2);
    assert.equal(tapesForLevel(level).every((tape) => tape.level === level), true);
  }
});

test('each tape is a complete four-act session', () => {
  for (const tape of VHS_TAPES) {
    assert.equal(tape.turns.length >= 6 && tape.turns.length <= 8, true, tape.id);
    assert.equal(tape.quiz.length, 4, tape.id);
    assert.equal(tape.grammar.length, 3, tape.id);
    assert.equal(tape.words.length >= 4 && tape.words.length <= 6, true, tape.id);
    assert.equal(tape.builder.length >= 3 && tape.builder.length <= 4, true, tape.id);
    const spoken = dialogueText(tape);
    const seconds = tapeDurationMs(tape.turns) / 1000;
    assert.equal(seconds >= 32 && seconds <= 48, true, `${tape.id} ${seconds}`);
    for (const item of tape.quiz) {
      assert.equal(item.options.length, 4, tape.id);
      assert.equal(item.answer >= 0 && item.answer < 4, true, tape.id);
      assert.equal(item.why.length > 8, true, tape.id);
    }
    for (const item of tape.grammar) {
      assert.equal(spoken.includes(item.line), true, item.line);
      assert.equal(item.line.toLowerCase().includes(item.answer.toLowerCase()), true, item.answer);
      assert.equal(item.options.includes(item.answer), true, item.answer);
      assert.equal(gappedLine(item).includes('____'), true, item.line);
      assert.equal(item.why.length > 8, true, tape.id);
    }
    for (const word of tape.words) {
      assert.equal(spoken.toLowerCase().includes(word.term.toLowerCase()) || word.quote.length > 0, true, word.term);
      assert.equal(word.meaning.length > 0, true, word.term);
      const meaningWords = word.meaning.split(/\s+/).filter(Boolean).length;
      assert.equal(meaningWords >= 5 && meaningWords <= 12, true, `${word.term}: ${word.meaning}`);
    }
  }
});

test('tape progress and the rewind clock stay local', () => {
  const memory = new Map<string, string>();
  const store = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
  };
  assert.deepEqual(readVhsProgress(store), {});
  const saved = markVhsSeen('last-boarding-call', 9, 12, store);
  assert.equal(stampLabel(saved['last-boarding-call']), 'WATCHED · 9/12');
  assert.equal(memory.get(VHS_PROGRESS_KEY)?.includes('last-boarding-call'), true);
  assert.equal(rewindMs(3200), 0);
  assert.equal(rewindMs(12000), 7000);
  assert.equal(formatVhsClock(12000), '00:12');
  const tape = VHS_TAPES[0];
  assert.equal(turnIndexAt(tape.turns, 0), 0);
  assert.equal(turnIndexAt(tape.turns, tapeDurationMs(tape.turns)), tape.turns.length - 1);
});

test('videoclub is reachable without a new database table', () => {
  const app = read('../App.tsx');
  const shell = read('../components/AppShell.tsx');
  const page = read('../components/VideoclubPage.tsx');
  const toml = read('../netlify.toml');
  const landing = read('../components/Landing.tsx');
  assert.match(app, /\/videoclub/);
  assert.match(app, /path === '\/videoclub' && !account.signedIn/);
  assert.match(shell, /label: 'VHS Video Club'/);
  assert.match(toml, /from = "\/videoclub"/);
  assert.match(landing, /href="\/videoclub"/);
  assert.equal(page.includes('speechSynthesis'), false);
  assert.match(page, /loadVhsLineAudio/);
  assert.match(page, /AnswerFeedback/);
  assert.match(page, /stashShareWords/);
  assert.match(page, /saveVocabularyWord/);
  assert.match(page, /Go to the quiz/);
  assert.match(page, /SUBS ON/);
  assert.match(page, /INSERT VHS/);
  assert.match(page, /PAUSE ❚❚/);
  assert.match(page, /REW ◀◀/);
  assert.match(page, /vhs-btn-primary/);
  assert.match(page, /Create free account/);
  assert.match(page, /Tap to skip/);
  assert.match(page, /Level \{item.level\}/);
  assert.match(landing, /VHS Video Club/);
  const spanish = /Todas|Nivel |Cinta vista|Toca para|Guardar en|Crear cuenta|Volver al|VISTA|Pasar al|Gramática|Pregunta/;
  assert.equal(spanish.test(page), false);
  assert.equal(spanish.test(read('../data/vhsTapes.ts')), false);
  const css = read('../videoclub.css');
  assert.match(css, /flex-direction:\s*column/);
  assert.match(css, /width:\s*240px/);
  assert.match(css, /#39ff14/);
  assert.match(css, /html\[data-theme="retro95"\] \.vhs-step/);
  assert.match(css, /border-radius:\s*0/);
  assert.equal(page.includes('supabase'), false);
});

test('tape audio looks up a curated line and picks the character voice', () => {
  const female = resolveVhsAudioLine('last-boarding-call', 0);
  const male = resolveVhsAudioLine('last-boarding-call', 1);
  assert.equal(female?.voice, AZURE_VOICE_FEMALE);
  assert.equal(male?.voice, AZURE_VOICE_MALE);
  assert.equal(vhsVoiceForTurn({ gender: 'female' }), 'en-US-AvaMultilingualNeural');
  assert.equal(vhsVoiceForTurn({ gender: 'male' }), 'en-US-AndrewMultilingualNeural');
  assert.equal(resolveVhsAudioLine('last-boarding-call', 99), null);
  assert.equal(resolveVhsAudioLine('../secret', 0), null);
  assert.equal(resolveVhsAudioLine('last-boarding-call', '1;drop'), null);
  const ssml = vhsLineSsml(female!);
  assert.match(ssml.ssml, /en-US-AvaMultilingualNeural/);
  assert.match(ssml.ssml, /night flight to Lisbon/);
  const api = read('../api/vhs-tape-audio.ts');
  assert.match(api, /resolveVhsAudioLine/);
  assert.match(api, /audio\/mpeg/);
  assert.match(api, /VHS_AUDIO_CACHE_CONTROL/);
  assert.equal(api.includes('auth_required'), false);
  assert.match(api, /body.text != null/);
});

test('measured clip lengths keep the highlighted line on the audio clock', () => {
  const durations = [2000, 3000, 1500];
  assert.deepEqual(cueFromDurations(durations, 0), { index: 0, offsetMs: 0, totalMs: 6500 });
  assert.deepEqual(cueFromDurations(durations, 2500), { index: 1, offsetMs: 500, totalMs: 6500 });
  assert.equal(cueFromDurations(durations, 5000).index, 2);
  assert.equal(elapsedFromCue(durations, 1, 500), 2500);
  assert.equal(cueFromDurations(durations, rewindMs(2500)).index, 0);
});

function hasWholeAnswer(text: string, answer: string): boolean {
  const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^A-Za-z])${escaped}(?:$|[^A-Za-z])`, 'i').test(text);
}

test('scene grammar hides the spoken line until the answer, and choices are not all A', () => {
  const page = read('../components/VideoclubPage.tsx');
  const tapes = read('../data/vhsTapes.ts');
  assert.equal(page.includes('«'), false);
  assert.equal(page.includes('»'), false);
  assert.equal(tapes.includes('«'), false);
  assert.equal(page.includes('item.quote'), false);
  assert.match(page, /item\.reveal && <p>"\{item\.reveal\}"<\/p>/);
  assert.match(page, /shuffleChoices\(item\.options, `\$\{tape\.id\}-grammar-/);

  const grammarSlots = new Set<number>();
  const quizSlots = new Set<number>();
  for (const tape of VHS_TAPES) {
    tape.grammar.forEach((item, index) => {
      const prompt = gappedLine(item);
      assert.equal(prompt.includes(item.line), false, item.line);
      assert.equal(hasWholeAnswer(prompt, item.answer), false, `${tape.id}: ${prompt}`);
      const options = shuffleChoices(item.options, `${tape.id}-grammar-${index}`);
      const slot = answerIndex(options, item.answer);
      assert.equal(slot >= 0, true, item.answer);
      grammarSlots.add(slot);
    });
    tape.quiz.forEach((item, index) => {
      const correct = item.options[item.answer];
      assert.equal(hasWholeAnswer(item.prompt, correct), false, item.prompt);
      const options = shuffleChoices(item.options, `${tape.id}-quiz-${index}`);
      quizSlots.add(answerIndex(options, correct));
    });
    tape.builder.forEach((item) => {
      assert.equal(hasWholeAnswer(item.prompt, item.answer), false, item.prompt);
    });
  }
  assert.equal(grammarSlots.size >= 3, true, [...grammarSlots].join(','));
  assert.equal(quizSlots.size >= 3, true, [...quizSlots].join(','));
  assert.equal([...grammarSlots].every((slot) => slot === 0), false);
});

test('tape notes and meanings stay in English and are long enough to save', () => {
  const catalog = read('../data/vhsTapes.ts');
  const page = read('../components/VideoclubPage.tsx');
  assert.equal(catalog.includes('es el personal'), false);
  assert.equal(catalog.includes('cuando la llamada'), false);
  assert.equal(catalog.includes('dthe desk'), false);
  const spanish = /\b(cuando|llamada|puerta|personal|tambien|también)\b|[áéíóúñ¿¡]/i;
  assert.equal(spanish.test(catalog), false);
  assert.equal(spanish.test(page), false);
  const desk = VHS_TAPES[0].words.find((word) => word.term === 'desk');
  const dead = VHS_TAPES[2].words.find((word) => word.term === 'goes dead');
  assert.match(desk?.note ?? '', /gate counter/);
  assert.match(dead?.note ?? '', /connection suddenly cuts off/);
  assert.equal(VHS_TAPES[0].words.find((word) => word.term === 'ticket')?.meaning, 'a printed or digital pass for a flight');
});
