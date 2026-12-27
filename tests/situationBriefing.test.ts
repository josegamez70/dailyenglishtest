import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { briefingModesUnlocked } from '../situations/briefing.ts';

test('the mission briefing stays locked until the learner ticks Got it', () => {
  assert.equal(briefingModesUnlocked(false), false);
  assert.equal(briefingModesUnlocked(true), true);
});

test('Today and Examples sit in separate boxed sections, and the briefing is a gated popup', () => {
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  const briefing = readFileSync(new URL('../components/SituationBriefing.tsx', import.meta.url), 'utf8');
  const player = readFileSync(new URL('../components/SituationAdventure.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../situationsPrototype.css', import.meta.url), 'utf8');

  assert.match(page, /situation-daily/);
  assert.match(page, /situation-examples/);
  assert.match(page, /situation-section-split/);
  assert.match(page, /situation-daily-badge/);
  assert.match(page, /Today's situation/);
  assert.match(page, /Examples/);
  assert.match(page, /SituationBriefing/);
  assert.match(page, /presentBriefing/);
  assert.match(page, /initialMode=\{session\.mode\}/);
  assert.match(page, /onDrawAgain=\{session\.source === 'bank'/);

  assert.match(briefing, /role="dialog"/);
  assert.match(briefing, /aria-modal="true"/);
  assert.match(briefing, /aria-label="Close briefing"/);
  assert.match(briefing, /event\.key === 'Escape'/);
  assert.match(briefing, /Got it — I understand the mission/);
  assert.match(briefing, /Tick the box above to choose a mode/);
  assert.match(briefing, /briefingModesUnlocked/);
  assert.match(briefing, /disabled=\{!unlocked\}/);
  assert.match(briefing, /TRAINING|ADVENTURE_MODES/);
  assert.match(briefing, /✓/);
  assert.match(briefing, /createPortal/);

  assert.match(player, /initialMode/);
  assert.match(player, /start\(initialMode\)/);
  assert.match(player, /<BackButton /);

  assert.match(css, /\.situation-daily,[\s\S]*?border:\s*3px solid #b45309/);
  assert.match(css, /\.situation-examples \{[\s\S]*?border-color:\s*#0f766e/);
  assert.match(css, /html\.editorial-dark \.situation-daily,[\s\S]*?border-color:\s*#fbbf24/);
  assert.match(css, /html\.editorial-dark \.situation-examples,[\s\S]*?border-color:\s*#5eead4/);
  assert.match(css, /html\[data-theme="retro95"\] \.situation-daily,[\s\S]*?background:\s*#ffffcc/);
  assert.match(css, /html\[data-theme="retro95"\] \.situation-examples \{[\s\S]*?background:\s*#e0ffff/);
  assert.match(css, /\.situation-briefing-scrim/);
  assert.match(css, /\.situation-briefing-card \{[\s\S]*?max-height:\s*min\(92dvh, 844px\)/);
  assert.match(css, /html\.editorial-dark \.situation-briefing-card,[\s\S]*?background:\s*#18243d/);
  assert.match(css, /html\[data-theme="retro95"\] \.situation-briefing-card \{[\s\S]*?background:\s*#c0c0c0/);
});
