/** Individual free accounts. Academy and paid plans do not use this number. */
export const FREE_LESSON_LIMIT = 12;

export const FREE_LIMIT_MESSAGE = `You have used your ${FREE_LESSON_LIMIT} free lessons. Premium is 3 € per month. These ${FREE_LESSON_LIMIT} lessons do not expire.`;

/** Typed custom topics only. List topics and Any topic are not counted. The day is Europe/Madrid, the same date take_custom_topic stores. */
export const CUSTOM_TOPIC_DAILY_LIMIT = 1;

export function customTopicDayKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

export function customTopicCap(limit = CUSTOM_TOPIC_DAILY_LIMIT): number {
  return Math.max(1, Math.floor(limit) || CUSTOM_TOPIC_DAILY_LIMIT);
}

export function customTopicRemaining(used: number, limit = CUSTOM_TOPIC_DAILY_LIMIT): number {
  const spent = Number.isFinite(used) ? Math.max(0, Math.floor(used)) : 0;
  return Math.max(0, customTopicCap(limit) - spent);
}

export function customTopicAllowanceLine(remaining: number | null, limit = CUSTOM_TOPIC_DAILY_LIMIT): string {
  const cap = customTopicCap(limit);
  const capText = cap === 1 ? '1 custom topic per day' : `${cap} custom topics per day`;
  if (remaining == null || !Number.isFinite(remaining)) return `${capText}.`;
  const left = Math.max(0, Math.floor(remaining));
  const leftText = left === 1 ? '1 left today' : `${left} left today`;
  return `${capText}. ${leftText}.`;
}

export function customTopicLimitMessage(limit = CUSTOM_TOPIC_DAILY_LIMIT): string {
  const count = customTopicCap(limit);
  const used = count === 1 ? "today's custom topic" : `today's ${count} custom topics`;
  return `You have used ${used}. Choose a topic from the list, or Any topic. Those lessons come from the saved bank.`;
}

/** Guide and legal copy. The number is CUSTOM_TOPIC_DAILY_LIMIT, counted on the Madrid day. */
export function customTopicLimitSentence(lang: 'en' | 'es' | 'it' = 'en', limit = CUSTOM_TOPIC_DAILY_LIMIT): string {
  const count = customTopicCap(limit);
  if (lang === 'it') {
    const times = count === 1 ? '1 al giorno' : `${count} al giorno`;
    return `Un argomento che scrivi tu è limitato a ${times}, contato nel giorno di Madrid. Un argomento della lista, o Any topic, arriva dalla banca salvata e non rientra in quel limite.`;
  }
  if (lang === 'es') {
    const times = count === 1 ? '1 al día' : `${count} al día`;
    return `Un tema que escribes tú está limitado a ${times}, contado en el día de Madrid. Un tema de la lista, o «Any topic», sale del banco guardado y no entra en ese límite.`;
  }
  const times = count === 1 ? '1 a day' : `${count} a day`;
  return `A topic you type is limited to ${times}, counted on the Madrid day. A topic from the list, or Any topic, comes from the saved bank and is not part of that limit.`;
}

/** A signed-in free account is not stopped by the old 12-lesson count. */
export function freeAccountBlocked(input: {
  plan: string | null | undefined;
  lessonsLeft: number;
  academyRole?: 'owner' | 'student' | null;
}): boolean {
  void input.plan;
  void input.lessonsLeft;
  void input.academyRole;
  return false;
}
