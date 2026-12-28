/** Official Daily English Test mascot files and the screens that show them. */

export const MASCOT_IDS = [
  'cassie-saludo',
  'cassie-reading',
  'cassie-listening',
  'cassie-dialogo',
  'cassie-vocabulario',
  'cassie-celebracion-5-de-5',
  'ping-y-pong-saludo',
  'ping-y-pong-reading',
  'ping-y-pong-listening',
  'ping-y-pong-dialogo',
  'ping-y-pong-vocabulario',
  'ping-y-pong-celebracion-5-de-5',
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
  'cassie-dialogo': {
    src: '/mascots/cassie-dialogo.png',
    alt: 'Cassie con dos bocadillos de diálogo',
    width: 344,
    height: 380,
  },
  'cassie-vocabulario': {
    src: '/mascots/cassie-vocabulario.png',
    alt: 'Cassie pensando en una palabra nueva',
    width: 328,
    height: 472,
  },
  'cassie-celebracion-5-de-5': {
    src: '/mascots/cassie-celebracion-5-de-5.png',
    alt: 'Cassie celebrando un resultado perfecto',
    width: 360,
    height: 483,
  },
  'ping-y-pong-saludo': {
    src: '/mascots/ping-y-pong-saludo.png',
    alt: 'Ping y Pong saludando',
    width: 360,
    height: 368,
  },
  'ping-y-pong-reading': {
    src: '/mascots/ping-y-pong-reading.png',
    alt: 'Ping y Pong leyendo',
    width: 339,
    height: 350,
  },
  'ping-y-pong-listening': {
    src: '/mascots/ping-y-pong-listening.png',
    alt: 'Ping y Pong escuchando',
    width: 360,
    height: 400,
  },
  'ping-y-pong-dialogo': {
    src: '/mascots/ping-y-pong-dialogo.png',
    alt: 'Ping y Pong, los dos personajes del diálogo',
    width: 360,
    height: 379,
  },
  'ping-y-pong-vocabulario': {
    src: '/mascots/ping-y-pong-vocabulario.png',
    alt: 'Ping y Pong con tarjetas de vocabulario',
    width: 358,
    height: 398,
  },
  'ping-y-pong-celebracion-5-de-5': {
    src: '/mascots/ping-y-pong-celebracion-5-de-5.png',
    alt: 'Ping y Pong celebrando un resultado perfecto',
    width: 360,
    height: 417,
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

export function loadingMascotId(practiceType: string | null | undefined): MascotId {
  return practiceType === 'listening' ? 'cassie-listening' : 'cassie-vocabulario';
}

/** One mascot for the create-exercise screen: dialogue, then the selected mode. */
export function configMascotId(
  practiceType: 'reading' | 'listening',
  format: 'text' | 'dialogue',
): MascotId {
  if (format === 'dialogue') return 'ping-y-pong-dialogo';
  return practiceType === 'listening' ? 'cassie-listening' : 'cassie-reading';
}

export function challengeMascotId(result: { correct: number; total: number; percent?: number | null } | null): MascotId {
  if (!result) return 'cassie-saludo';
  return resultMascotId(result.correct, result.total, result.percent);
}

export type PracticeSection = 'grammar' | 'task-packs' | 'situations' | 'videoclub';

/** Header mascot for the four remaining practice sections. */
export function sectionHeaderMascotId(section: PracticeSection): MascotId {
  if (section === 'grammar') return 'cassie-vocabulario';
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

/** First speaker is Ping (A, blue). Second speaker is Pong (B, yellow). */
export function speakerSlot(speaker: string, speakers: string[]): 'a' | 'b' {
  const index = speakers.findIndex((name) => name.toLowerCase() === String(speaker ?? '').trim().toLowerCase());
  return index === 1 ? 'b' : 'a';
}

export function resultEncouragement(score: number, total: number, percent?: number | null): string {
  if (isPerfectScore(score, total, percent)) return 'Perfect score. Cassie is celebrating with you.';
  return 'Good effort. Keep practising — every exercise helps.';
}
