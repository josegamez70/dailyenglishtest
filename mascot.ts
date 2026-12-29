/** Official Daily English Test mascot files and the screens that show them. */

export const MASCOT_IDS = [
  'cassie-saludo',
  'cassie-reading',
  'cassie-listening',
  'cassie-reading-dialogo',
  'cassie-listening-dialogo',
  'cassie-dialogo',
  'cassie-vocabulario',
  'cassie-grammar',
  'cassie-celebracion-5-de-5',
] as const;

/** Reading and Listening poses swapped on the create-exercise screen. */
export const CONFIG_MASCOT_IDS = [
  'cassie-reading',
  'cassie-listening',
  'cassie-reading-dialogo',
  'cassie-listening-dialogo',
] as const;

export type MascotId = (typeof MASCOT_IDS)[number];

export type MascotMeta = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export const MASCOTS: Record<MascotId, MascotMeta> = {
  'cassie-saludo': {
    src: '/mascots/cassie-saludo.png',
    alt: 'Cassie, la mascota de Daily English Test, saludando',
    width: 360,
    height: 461,
  },
  'cassie-reading': {
    src: '/mascots/cassie-reading.png',
    alt: 'Cassie leyendo un libro',
    width: 319,
    height: 379,
  },
  'cassie-listening': {
    src: '/mascots/cassie-listening.png',
    alt: 'Cassie escuchando con auriculares',
    width: 360,
    height: 515,
  },
  'cassie-reading-dialogo': {
    src: '/mascots/cassie-reading-dialogo.png',
    alt: 'Cassie leyendo un diálogo',
    width: 734,
    height: 768,
  },
  'cassie-listening-dialogo': {
    src: '/mascots/cassie-listening-dialogo.png',
    alt: 'Cassie escuchando un diálogo',
    width: 631,
    height: 768,
  },
  'cassie-dialogo': {
    src: '/mascots/cassie-dialogo.png',
    alt: 'Cassie presentando el diálogo',
    width: 344,
    height: 380,
  },
  'cassie-vocabulario': {
    src: '/mascots/cassie-vocabulario.png',
    alt: 'Cassie pensando en una palabra nueva',
    width: 328,
    height: 472,
  },
  'cassie-grammar': {
    src: '/mascots/cassie-grammar.png',
    alt: 'Cassie con lápiz y libreta',
    width: 550,
    height: 768,
  },
  'cassie-celebracion-5-de-5': {
    src: '/mascots/cassie-celebracion-5-de-5.png',
    alt: 'Cassie celebrando un resultado perfecto',
    width: 360,
    height: 483,
  },
};

export function mascotSrc(id: MascotId): string {
  return MASCOTS[id].src;
}

export function mascotAlt(id: MascotId): string {
  return MASCOTS[id].alt;
}

/** Perfect only when every item is correct, or the shown percent is 100. */
export function isPerfectScore(score: number, total: number, percent?: number | null): boolean {
  if (Number.isFinite(total) && total > 0 && score === total) return true;
  if (percent === 100 && Number.isFinite(score) && Number.isFinite(total) && total > 0 && score >= total) return true;
  return false;
}

export function resultMascotId(score: number, total: number, percent?: number | null): MascotId {
  return isPerfectScore(score, total, percent) ? 'cassie-celebracion-5-de-5' : 'cassie-vocabulario';
}

export function loadingMascotId(
  practiceType: string | null | undefined,
  format?: string | null,
): MascotId {
  if (practiceType === 'grammar') return 'cassie-grammar';
  if (format === 'dialogue' && (practiceType === 'reading' || practiceType === 'listening')) {
    return configMascotId(practiceType, 'dialogue');
  }
  if (practiceType === 'listening') return 'cassie-listening';
  return 'cassie-vocabulario';
}

/** One mascot for the create-exercise screen from the selected mode and format. */
export function configMascotId(
  practiceType: 'reading' | 'listening',
  format: 'text' | 'dialogue',
): MascotId {
  if (format === 'dialogue') {
    return practiceType === 'listening' ? 'cassie-listening-dialogo' : 'cassie-reading-dialogo';
  }
  return practiceType === 'listening' ? 'cassie-listening' : 'cassie-reading';
}

export function challengeMascotId(result: { correct: number; total: number; percent?: number | null } | null): MascotId {
  if (!result) return 'cassie-saludo';
  return resultMascotId(result.correct, result.total, result.percent);
}

export type PracticeSection = 'grammar' | 'task-packs' | 'situations' | 'videoclub';

/** Header mascot for the four remaining practice sections. */
export function sectionHeaderMascotId(section: PracticeSection): MascotId {
  if (section === 'grammar') return 'cassie-grammar';
  if (section === 'task-packs') return 'cassie-saludo';
  if (section === 'situations') return 'cassie-dialogo';
  return 'cassie-listening';
}

export function uniqueSpeakers(turns: { speaker: string }[]): string[] {
  const names: string[] = [];
  for (const turn of turns) {
    const name = String(turn.speaker ?? '').trim();
    if (!name) continue;
    if (!names.some((item) => item.toLowerCase() === name.toLowerCase())) names.push(name);
  }
  return names;
}

/** First speaker is A (blue). Second speaker is B (gold). */
export function speakerSlot(speaker: string, speakers: string[]): 'a' | 'b' {
  const index = speakers.findIndex((name) => name.toLowerCase() === String(speaker ?? '').trim().toLowerCase());
  return index === 1 ? 'b' : 'a';
}

export function resultEncouragement(score: number, total: number, percent?: number | null): string {
  if (isPerfectScore(score, total, percent)) return 'Perfect score. Cassie is celebrating with you.';
  return 'Good effort. Keep practising — every exercise helps.';
}
