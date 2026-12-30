import { writeFileSync } from 'node:fs';

const context = String(process.env.CONTEXT ?? '').trim();
writeFileSync(
  new URL('../dailySituationDeployContext.ts', import.meta.url),
  `/** Filled at Netlify build time from CONTEXT. Empty means unknown, so writes stay off. */\nexport const BAKED_DAILY_SITUATION_CONTEXT = ${JSON.stringify(context)};\n`,
);
