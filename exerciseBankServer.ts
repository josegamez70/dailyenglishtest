import type { SupabaseClient } from '@supabase/supabase-js';
import {
  bankUnavailable,
  canBankGrammarSet,
  canBankListeningLesson,
  grammarBankPayload,
  grammarContentHash,
  grammarSetFromBankPayload,
  grammarUsesBank,
  isBankId,
  isListeningAudioPath,
  listeningAudioPath,
  listeningBankPayload,
  listeningContentHash,
  dialogueAudioNeedsRespeak,
  LISTENING_SPEECH_REVISION,
  listeningDimensions,
  listeningLessonFromBankPayload,
  readingLessonFromBankPayload,
  type ReadingBankLesson,
  grammarSlotKey,
  listeningSlotKey,
  readingBankProblems,
  readingContentHash,
  readingCatalogTopics,
  readingSlotKey,
  readingSlotWordCount,
  type ReadingBankPiece,
  type ExerciseBankKind,
  type GrammarSlot,
  type ListeningLesson,
  type ListeningSlot,
  type RefillInsertResult,
} from './exerciseBank.ts';
import { savedListeningCachePath, savedListeningSpeech } from './savedListeningAudio.ts';
import { DEFAULT_DIALOGUE_VOICE_PAIR, DEFAULT_MONOLOGUE_VOICE, buildListeningSsml, storedDialogueVoicePair, storedListeningVoice, storedMonologueVoiceIndex, synthesizeNeuralMp3 } from './azureSpeech.ts';
import { readEnvValue, runtimeEnv } from './taskMail.ts';
import type { DialogueTurn } from './dialogue.ts';
import type { GrammarRequest, GrammarSet } from './grammarSet.ts';

const LISTENING_BUCKET = 'listening-audio';
const SIGNED_URL_SECONDS = 60 * 60;

const CLAIM_ATTEMPTS = 4;

type ClaimRow = { id: string; payload: unknown; dimensions: unknown };

function readClaim(data: unknown): { status: 'ok'; row: ClaimRow } | { status: 'empty' | 'conflict' | 'bad' } {
  let value = data;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value) as unknown;
    } catch {
      return { status: 'bad' };
    }
  }
  if (!value || typeof value !== 'object') return { status: 'bad' };
  const record = value as Record<string, unknown>;
  if (record.status === 'empty') return { status: 'empty' };
  if (record.status === 'conflict') return { status: 'conflict' };
  if (record.status !== 'ok' || typeof record.id !== 'string' || !isBankId(record.id)) return { status: 'bad' };
  return { status: 'ok', row: { id: record.id, payload: record.payload, dimensions: record.dimensions ?? null } };
}

/**
 * How many rows each combination already has. An empty map means the refill
 * treats every cell as empty (the count function is not applied yet, or it failed).
 */
export async function exerciseBankFillCounts(
  admin: SupabaseClient,
  kind: ExerciseBankKind,
): Promise<Map<string, number>> {
  if (kind === 'reading') return readingFillCounts(admin);
  const result = await admin.rpc('exercise_bank_fill_counts', { bank_kind: kind });
  const counts = new Map<string, number>();
  if (result.error) {
    if (!bankUnavailable(result.error)) {
      console.error(JSON.stringify({ exerciseBank: 'counts_failed', code: result.error.code ?? '' }));
    }
    return counts;
  }
  const rows = Array.isArray(result.data) ? result.data : [];
  for (const row of rows) {
    const record = row as {
      level?: unknown;
      exercise_type?: unknown;
      topic?: unknown;
      word_count?: unknown;
      question_count?: unknown;
      n?: unknown;
    };
    const n = Number(record.n ?? 0);
    if (!Number.isFinite(n) || n <= 0) continue;
    const key = kind === 'grammar'
      ? grammarSlotKey({
        level: String(record.level ?? '') as GrammarSlot['level'],
        exercise: String(record.exercise_type ?? '') as GrammarSlot['exercise'],
      })
      : listeningSlotKey({
        level: String(record.level ?? '') as ListeningSlot['level'],
        format: String(record.exercise_type ?? '') as ListeningSlot['format'],
        topic: String(record.topic ?? ''),
        wordCount: Number(record.word_count ?? 0),
        questionCount: Number(record.question_count ?? 0),
      });
    counts.set(key, n);
  }
  return counts;
}

export async function exerciseBankReady(admin: SupabaseClient): Promise<boolean> {
  const probe = await admin.from('exercise_bank').select('id').limit(1);
  return !probe.error;
}

/**
 * One unseen grammar set for this person, already recorded as served.
 * A missing table or a custom topic returns null so the caller can generate live.
 */
export async function claimGrammarFromBank(
  admin: SupabaseClient,
  userId: string,
  request: GrammarRequest,
): Promise<{ id: string; set: GrammarSet } | null> {
  if (!grammarUsesBank(request.topic)) return null;
  for (let attempt = 0; attempt < CLAIM_ATTEMPTS; attempt += 1) {
    const result = await admin.rpc('claim_grammar_bank_item', {
      uid: userId,
      grammar_level: request.level,
      grammar_exercise: request.exercise,
    });
    if (result.error) {
      if (!bankUnavailable(result.error)) {
        console.error(JSON.stringify({ exerciseBank: 'claim_failed', code: result.error.code ?? '' }));
      }
      return null;
    }
    const claim = readClaim(result.data);
    if (claim.status === 'empty' || claim.status === 'bad') return null;
    if (claim.status === 'conflict') continue;
    const set = grammarSetFromBankPayload(claim.row.payload, request);
    if (!set) {
      await releaseGrammarBankItem(admin, userId, claim.row.id);
      continue;
    }
    return { id: claim.row.id, set };
  }
  return null;
}

/**
 * One unseen reading text for this person, already recorded as served.
 * Today and tomorrow's challenge pieces are skipped. A missing function returns null.
 */
export async function claimReadingFromBank(
  admin: SupabaseClient,
  userId: string,
  request: { level: string; topic: string | null; minWords?: number; maxWords?: number },
): Promise<{ id: string; lesson: ReadingBankLesson } | null> {
  for (let attempt = 0; attempt < CLAIM_ATTEMPTS; attempt += 1) {
    const ranged = request.minWords != null && request.maxWords != null
      ? await admin.rpc('claim_reading_bank_for_length', {
        uid: userId,
        reading_level: request.level,
        reading_topic: request.topic ?? '',
        min_words: Math.floor(request.minWords),
        max_words: Math.ceil(request.maxWords),
      })
      : null;
    const result = ranged && !ranged.error
      ? ranged
      : ranged && !bankUnavailable(ranged.error)
        ? ranged
        : await admin.rpc('claim_reading_bank_item', {
          uid: userId,
          reading_level: request.level,
          reading_topic: request.topic ?? '',
        });
    if (ranged && !ranged.error && result.data && typeof result.data === 'object' && (result.data as { status?: string }).status === 'empty') {
      return null;
    }
    if (result.error) {
      if (!bankUnavailable(result.error)) {
        console.error(JSON.stringify({ exerciseBank: 'reading_claim_failed', code: result.error.code ?? '' }));
      }
      return null;
    }
    const claim = readClaim(result.data);
    if (claim.status === 'empty' || claim.status === 'bad') return null;
    if (claim.status === 'conflict') continue;
    const lesson = readingLessonFromBankPayload(claim.row.payload, request.topic ?? '');
    if (!lesson) {
      await releaseGrammarBankItem(admin, userId, claim.row.id);
      continue;
    }
    return { id: claim.row.id, lesson };
  }
  return null;
}

export async function releaseGrammarBankItem(
  admin: SupabaseClient,
  userId: string,
  exerciseId: string,
): Promise<void> {
  if (!userId || !isBankId(exerciseId)) return;
  const deleted = await admin
    .from('exercise_bank_serves')
    .delete()
    .eq('user_id', userId)
    .eq('exercise_id', exerciseId);
  if (deleted.error && !bankUnavailable(deleted.error)) {
    console.error(JSON.stringify({ exerciseBank: 'release_failed', code: deleted.error.code ?? '' }));
  }
}

async function trimGrammarSlot(admin: SupabaseClient, slot: GrammarSlot, cap: number): Promise<void> {
  for (let pass = 0; pass < 20; pass += 1) {
    const listed = await admin
      .from('exercise_bank')
      .select('id')
      .eq('kind', 'grammar')
      .eq('level', slot.level)
      .eq('exercise_type', slot.exercise)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(cap, cap + 199);
    if (listed.error) {
      if (!bankUnavailable(listed.error)) {
        console.error(JSON.stringify({ exerciseBank: 'trim_failed', code: listed.error.code ?? '' }));
      }
      return;
    }
    const ids = (listed.data ?? []).map((row) => String(row.id ?? '')).filter(isBankId);
    if (!ids.length) return;
    const deleted = await admin.from('exercise_bank').delete().in('id', ids);
    if (deleted.error || ids.length < 200) {
      if (deleted.error && !bankUnavailable(deleted.error)) {
        console.error(JSON.stringify({ exerciseBank: 'trim_failed', code: deleted.error.code ?? '' }));
      }
      return;
    }
  }
}

/** Insert one validated set. A repeated hash is skipped. Rows past the cap are the oldest. */
export async function insertGrammarBankItem(
  admin: SupabaseClient,
  set: GrammarSet,
  cap: number,
): Promise<RefillInsertResult> {
  if (!canBankGrammarSet(set)) return 'invalid';
  const payload = grammarBankPayload(set);
  if (!grammarSetFromBankPayload(payload, { level: set.level, exercise: set.exercise, topic: '' })) return 'invalid';
  const inserted = await admin.from('exercise_bank').insert({
    kind: 'grammar',
    level: set.level,
    exercise_type: set.exercise,
    dimensions: {},
    payload,
    content_hash: grammarContentHash(set),
  }).select('id').maybeSingle();
  if (inserted.error) {
    if (inserted.error.code === '23505') return 'duplicate';
    if (inserted.error.code === '23514') return 'invalid';
    if (bankUnavailable(inserted.error)) return 'unavailable';
    console.error(JSON.stringify({ exerciseBank: 'insert_failed', code: inserted.error.code ?? '' }));
    return 'error';
  }
  await trimGrammarSlot(admin, { level: set.level, exercise: set.exercise }, cap);
  return 'inserted';
}

async function readingFillCounts(admin: SupabaseClient): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (let from = 0; from < 20000; from += 1000) {
    const listed = await admin
      .from('exercise_bank')
      .select('level, dimensions')
      .eq('kind', 'reading')
      .eq('active', true)
      .range(from, from + 999);
    if (listed.error) {
      if (!bankUnavailable(listed.error)) {
        console.error(JSON.stringify({ exerciseBank: 'reading_counts_failed', code: listed.error.code ?? '' }));
      }
      return counts;
    }
    const rows = listed.data ?? [];
    for (const row of rows) {
      const dimensions = row.dimensions && typeof row.dimensions === 'object'
        ? row.dimensions as { topic?: unknown; wordCount?: unknown }
        : {};
      const level = String(row.level ?? '') as 'B1' | 'B2' | 'C1';
      const wordCount = readingSlotWordCount(level, Number(dimensions.wordCount ?? 0));
      if (wordCount == null) continue;
      const key = readingSlotKey({
        level,
        topic: String(dimensions.topic ?? ''),
        wordCount,
      });
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (rows.length < 1000) break;
  }
  return counts;
}

/** Insert one reading that already passed the bank checks. A repeated hash is skipped. */
export async function insertReadingBankItem(
  admin: SupabaseClient,
  piece: ReadingBankPiece,
  cap: number,
): Promise<RefillInsertResult> {
  if (readingBankProblems(piece).length > 0) return 'invalid';
  const wordCount = piece.story.trim().split(/\s+/).filter(Boolean).length;
  const topicLabel = readingCatalogTopics().find((topic) => topic.value === piece.topic)?.label ?? piece.topic;
  const payload = {
    mode: 'reading',
    level: piece.level,
    format: 'text',
    topic: topicLabel,
    title: piece.title.trim(),
    story: piece.story.trim(),
    dialogue: [],
    vocabulary: piece.vocabulary.map((item) => ({ word: item.word.trim(), definition: item.definition.trim() })),
    quiz: piece.quiz.map((item) => ({
      question: item.question.trim(),
      options: item.options.map((option) => option.trim()),
      correctAnswer: item.correctAnswer.trim(),
      explanation: item.explanation.trim(),
      supportingSentence: item.supportingSentence.trim(),
      ...(item.skill ? { skill: item.skill } : {}),
    })),
    wordCount,
    questionCount: 5,
  };
  if (!readingLessonFromBankPayload(payload, piece.topic)) return 'invalid';
  const inserted = await admin.from('exercise_bank').insert({
    kind: 'reading',
    level: piece.level,
    exercise_type: 'text',
    dimensions: { topic: piece.topic, wordCount, questionCount: 5 },
    payload,
    content_hash: readingContentHash(piece),
  }).select('id').maybeSingle();
  if (inserted.error) {
    if (inserted.error.code === '23505') return 'duplicate';
    if (inserted.error.code === '23514') return 'invalid';
    if (bankUnavailable(inserted.error)) return 'unavailable';
    console.error(JSON.stringify({ exerciseBank: 'insert_failed', code: inserted.error.code ?? '' }));
    return 'error';
  }
  const band = readingSlotWordCount(piece.level, wordCount);
  if (band != null) await trimReadingSlot(admin, { level: piece.level, topic: piece.topic, wordCount: band }, cap);
  return 'inserted';
}

/** Drop the oldest rows in one level × topic × length band. Stored counts vary inside the band. */
async function trimReadingSlot(
  admin: SupabaseClient,
  slot: { level: 'B1' | 'B2' | 'C1'; topic: string; wordCount: number },
  cap: number,
): Promise<void> {
  const listed = await admin
    .from('exercise_bank')
    .select('id, dimensions, created_at')
    .eq('kind', 'reading')
    .eq('level', slot.level)
    .eq('exercise_type', 'text')
    .filter('dimensions->>topic', 'eq', slot.topic)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(5000);
  if (listed.error || !(listed.data ?? []).length) return;
  const same = (listed.data ?? []).filter((row) => {
    const dimensions = row.dimensions && typeof row.dimensions === 'object'
      ? row.dimensions as { wordCount?: unknown }
      : {};
    return readingSlotWordCount(slot.level, Number(dimensions.wordCount ?? 0)) === slot.wordCount;
  });
  const ids = same.slice(cap).map((row) => String(row.id ?? '')).filter(isBankId);
  if (!ids.length) return;
  await admin.from('exercise_bank').delete().in('id', ids);
}

function audioPathFromDimensions(dimensions: unknown): string {
  if (!dimensions || typeof dimensions !== 'object') return '';
  const path = String((dimensions as { audioPath?: unknown }).audioPath ?? '');
  return isListeningAudioPath(path) ? path : '';
}

export function audioSlowPathFromDimensions(dimensions: unknown): string {
  if (!dimensions || typeof dimensions !== 'object') return '';
  const path = String((dimensions as { audioSlowPath?: unknown }).audioSlowPath ?? '');
  return isListeningAudioPath(path) ? path : '';
}

/** Pair stored on a bank row. Older dialogue rows without one stay on Ava and Andrew. */
export function voicePairFromDimensions(dimensions: unknown): number {
  if (!dimensions || typeof dimensions !== 'object') return DEFAULT_DIALOGUE_VOICE_PAIR;
  return storedDialogueVoicePair((dimensions as { voicePair?: unknown }).voicePair) ?? DEFAULT_DIALOGUE_VOICE_PAIR;
}

/** Voice stored on a listening bank row. Older stories without one stay on Ava. */
export function listeningVoiceFromDimensions(format: string, dimensions: unknown): number {
  if (format !== 'text') return voicePairFromDimensions(dimensions);
  if (!dimensions || typeof dimensions !== 'object') return DEFAULT_MONOLOGUE_VOICE;
  return storedMonologueVoiceIndex((dimensions as { voicePair?: unknown }).voicePair) ?? DEFAULT_MONOLOGUE_VOICE;
}

async function deleteListeningObjects(admin: SupabaseClient, paths: string[]): Promise<void> {
  const clean = paths.filter(isListeningAudioPath);
  if (!clean.length) return;
  const removed = await admin.storage.from(LISTENING_BUCKET).remove(clean);
  if (removed.error) {
    console.error(JSON.stringify({ exerciseBank: 'audio_delete_failed', message: removed.error.message.slice(0, 160) }));
  }
}

/** A private-bucket URL for one stored mp3. The path itself never leaves the server except as this signature. */
export async function signListeningAudio(admin: SupabaseClient, audioPath: string): Promise<string | null> {
  if (!isListeningAudioPath(audioPath)) return null;
  const signed = await admin.storage.from(LISTENING_BUCKET).createSignedUrl(audioPath, SIGNED_URL_SECONDS);
  if (signed.error || !signed.data?.signedUrl) {
    if (signed.error) {
      console.error(JSON.stringify({ exerciseBank: 'audio_sign_failed', message: signed.error.message.slice(0, 160) }));
    }
    return null;
  }
  return signed.data.signedUrl;
}

export async function uploadListeningAudio(
  admin: SupabaseClient,
  audioPath: string,
  bytes: Uint8Array,
): Promise<'ok' | 'exists' | 'error' | 'unavailable'> {
  if (!isListeningAudioPath(audioPath) || bytes.byteLength < 64) return 'error';
  const uploaded = await admin.storage.from(LISTENING_BUCKET).upload(audioPath, bytes, {
    contentType: 'audio/mpeg',
    upsert: false,
  });
  if (!uploaded.error) return 'ok';
  const message = uploaded.error.message.toLowerCase();
  if (message.includes('already exists') || message.includes('duplicate') || message.includes('409')) return 'exists';
  if (message.includes('bucket') || message.includes('not found')) return 'unavailable';
  console.error(JSON.stringify({ exerciseBank: 'audio_upload_failed', message: uploaded.error.message.slice(0, 160) }));
  return 'error';
}

/**
 * One unseen listening lesson for this person, already recorded as served.
 * A missing table or a custom topic returns null so the caller can generate live.
 */
export async function claimListeningFromBank(
  admin: SupabaseClient,
  userId: string,
  request: { level: string; format: string; topic: string | null; wordCount: number; questionCount: number },
): Promise<{ id: string; lesson: ListeningLesson; audioPath: string; audioSlowPath: string; voicePair: number } | null> {
  for (let attempt = 0; attempt < CLAIM_ATTEMPTS; attempt += 1) {
    const result = await admin.rpc('claim_listening_bank_item', {
      uid: userId,
      listening_level: request.level,
      listening_format: request.format,
      listening_topic: request.topic ?? '',
      listening_words: request.wordCount,
      listening_questions: request.questionCount,
    });
    if (result.error) {
      if (!bankUnavailable(result.error)) {
        console.error(JSON.stringify({ exerciseBank: 'listening_claim_failed', code: result.error.code ?? '' }));
      }
      return null;
    }
    const claim = readClaim(result.data);
    if (claim.status === 'empty' || claim.status === 'bad') return null;
    if (claim.status === 'conflict') continue;
    const dimensions = claim.row.dimensions;
    const lesson = listeningLessonFromBankPayload(claim.row.payload, dimensions, request);
    const audioPath = audioPathFromDimensions(dimensions);
    if (!lesson || !audioPath) {
      await releaseGrammarBankItem(admin, userId, claim.row.id);
      continue;
    }
    if (lesson.format === 'dialogue') {
      await respeakStaleDialogue(admin, { id: claim.row.id, payload: claim.row.payload, dimensions });
    }
    return {
      id: claim.row.id,
      lesson,
      audioPath,
      audioSlowPath: audioSlowPathFromDimensions(dimensions),
      voicePair: listeningVoiceFromDimensions(lesson.format, dimensions),
    };
  }
  return null;
}

function dialogueTurns(payload: unknown): DialogueTurn[] {
  if (!payload || typeof payload !== 'object') return [];
  const body = payload as { format?: unknown; dialogue?: unknown };
  if (body.format !== 'dialogue' || !Array.isArray(body.dialogue)) return [];
  return body.dialogue.flatMap((turn) => {
    if (!turn || typeof turn !== 'object') return [];
    const record = turn as { speaker?: unknown; line?: unknown; gender?: unknown };
    const speaker = String(record.speaker ?? '').trim();
    const line = String(record.line ?? '').trim();
    if (!speaker || !line) return [];
    return [{ speaker, line, gender: record.gender === 'male' ? 'male' as const : 'female' as const }];
  });
}

/**
 * Replace one stored conversation mp3 only when its spoken text still says a name it should not.
 * A greeting in the first two lines is left as it is. Text lessons are left alone.
 * A missing Azure key skips the file. The lesson text is not sent to Gemini.
 */
export async function respeakStaleDialogue(
  admin: SupabaseClient,
  row: { id: string; payload: unknown; dimensions: unknown },
): Promise<'current' | 'spoken' | 'skipped' | 'failed'> {
  const turns = dialogueTurns(row.payload);
  if (!turns.length || !dialogueAudioNeedsRespeak('dialogue', row.dimensions, turns)) return turns.length ? 'current' : 'skipped';
  const env = runtimeEnv();
  const key = readEnvValue(env, 'AZURE_SPEECH_KEY');
  const region = readEnvValue(env, 'AZURE_SPEECH_REGION');
  if (!key || !region || !isBankId(row.id)) return 'skipped';
  const storedPair = storedDialogueVoicePair(
    row.dimensions && typeof row.dimensions === 'object' ? (row.dimensions as { voicePair?: unknown }).voicePair : undefined,
  );
  const speech = buildListeningSsml({
    format: 'dialogue',
    story: '',
    dialogue: turns,
    ...(storedPair != null ? { voicePair: storedPair } : {}),
  });
  if (!speech.lines.length) return 'skipped';
  console.log(JSON.stringify({ stage: 'dialogue_respeak', id: row.id, spokenLines: speech.lines }));
  const audio = await synthesizeNeuralMp3({ key, region, ssml: speech.ssml, spokenCharacters: speech.spokenCharacters });
  if (!audio.ok) return 'failed';
  const dimensions = row.dimensions && typeof row.dimensions === 'object' ? { ...(row.dimensions as Record<string, unknown>) } : {};
  const audioPath = audioPathFromDimensions(dimensions);
  if (!audioPath) return 'skipped';
  const replaced = await admin.storage.from(LISTENING_BUCKET).upload(audioPath, audio.audio, {
    contentType: 'audio/mpeg',
    upsert: true,
  });
  if (replaced.error) return 'failed';
  const slowPath = audioSlowPathFromDimensions(dimensions);
  if (slowPath) {
    const slowSpeech = buildListeningSsml({
      format: 'dialogue',
      story: '',
      dialogue: turns,
      ...(storedPair != null ? { voicePair: storedPair } : {}),
    }, { slow: true, profileSpeed: 1 });
    const slow = await synthesizeNeuralMp3({ key, region, ssml: slowSpeech.ssml, spokenCharacters: slowSpeech.spokenCharacters });
    if (slow.ok) {
      await admin.storage.from(LISTENING_BUCKET).upload(slowPath, slow.audio, { contentType: 'audio/mpeg', upsert: true });
    }
  }
  dimensions.speechRevision = LISTENING_SPEECH_REVISION;
  const saved = await admin.from('exercise_bank').update({ dimensions }).eq('id', row.id);
  return saved.error ? 'failed' : 'spoken';
}

/** True when this person was given this bank row. Used before signing its audio. */
export async function userWasServedBankItem(
  admin: SupabaseClient,
  userId: string,
  exerciseId: string,
): Promise<boolean> {
  if (!userId || !isBankId(exerciseId)) return false;
  const row = await admin
    .from('exercise_bank_serves')
    .select('exercise_id')
    .eq('user_id', userId)
    .eq('exercise_id', exerciseId)
    .maybeSingle();
  if (row.error) return false;
  return Boolean(row.data);
}

export async function listeningAudioPathForRow(admin: SupabaseClient, exerciseId: string): Promise<string | null> {
  if (!isBankId(exerciseId)) return null;
  const row = await admin
    .from('exercise_bank')
    .select('kind, dimensions')
    .eq('id', exerciseId)
    .maybeSingle();
  if (row.error || !row.data || row.data.kind !== 'listening') return null;
  const path = audioPathFromDimensions(row.data.dimensions);
  return path || null;
}

async function trimListeningSlot(admin: SupabaseClient, slot: ListeningSlot, cap: number): Promise<void> {
  for (let pass = 0; pass < 20; pass += 1) {
    const listed = await admin
      .from('exercise_bank')
      .select('id, dimensions')
      .eq('kind', 'listening')
      .eq('level', slot.level)
      .eq('exercise_type', slot.format)
      .filter('dimensions->>topic', 'eq', slot.topic)
      .filter('dimensions->>wordCount', 'eq', String(slot.wordCount))
      .filter('dimensions->>questionCount', 'eq', String(slot.questionCount))
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(cap, cap + 199);
    if (listed.error) {
      if (!bankUnavailable(listed.error)) {
        console.error(JSON.stringify({ exerciseBank: 'trim_failed', code: listed.error.code ?? '' }));
      }
      return;
    }
    const rows = listed.data ?? [];
    const ids = rows.map((row) => String(row.id ?? '')).filter(isBankId);
    if (!ids.length) return;
    const paths = rows.flatMap((row) => [
      audioPathFromDimensions(row.dimensions),
      audioSlowPathFromDimensions(row.dimensions),
    ]);
    await deleteListeningObjects(admin, paths);
    const deleted = await admin.from('exercise_bank').delete().in('id', ids);
    if (deleted.error || ids.length < 200) {
      if (deleted.error && !bankUnavailable(deleted.error)) {
        console.error(JSON.stringify({ exerciseBank: 'trim_failed', code: deleted.error.code ?? '' }));
      }
      return;
    }
  }
}

/** Insert one validated listening lesson and its mp3. A repeated hash is skipped. Oldest rows past the cap are deleted, with their files. */
export async function insertListeningBankItem(
  admin: SupabaseClient,
  lesson: ListeningLesson,
  audio: Uint8Array,
  cap: number,
  slowAudio?: Uint8Array | null,
  voicePair?: number,
): Promise<RefillInsertResult> {
  if (!canBankListeningLesson(lesson)) return 'invalid';
  const hash = listeningContentHash(lesson);
  const audioPath = listeningAudioPath(hash);
  const storedPair = storedListeningVoice(lesson.format, voicePair);
  const speech = savedListeningSpeech({
    format: lesson.format,
    story: lesson.story,
    dialogue: lesson.dialogue,
    ...(storedPair != null ? { voicePair: storedPair } : {}),
  });
  const payload = listeningBankPayload(lesson);
  const plannedSlowPath = slowAudio && speech
    ? savedListeningCachePath(speech, { slow: true, profileSpeed: 1 })
    : '';
  if (!listeningLessonFromBankPayload(payload, listeningDimensions(lesson, audioPath, plannedSlowPath || undefined, storedPair ?? undefined), {
    level: lesson.level,
    format: lesson.format,
    topic: lesson.topicValue,
    wordCount: lesson.wordCount,
    questionCount: lesson.questionCount,
  })) return 'invalid';
  const uploaded = await uploadListeningAudio(admin, audioPath, audio);
  if (uploaded === 'unavailable') return 'unavailable';
  if (uploaded === 'error') return 'error';
  let audioSlowPath = '';
  let slowUploaded: 'ok' | 'exists' | 'error' | 'unavailable' | '' = '';
  if (plannedSlowPath && slowAudio) {
    slowUploaded = await uploadListeningAudio(admin, plannedSlowPath, slowAudio);
    if (slowUploaded === 'ok' || slowUploaded === 'exists') audioSlowPath = plannedSlowPath;
  }
  const dimensions = listeningDimensions(lesson, audioPath, audioSlowPath || undefined, storedPair ?? undefined);
  const inserted = await admin.from('exercise_bank').insert({
    kind: 'listening',
    level: lesson.level,
    exercise_type: lesson.format,
    dimensions,
    payload,
    content_hash: hash,
  }).select('id').maybeSingle();
  if (inserted.error) {
    if (inserted.error.code === '23505') return 'duplicate';
    if (uploaded === 'ok' || slowUploaded === 'ok') {
      await deleteListeningObjects(admin, [
        uploaded === 'ok' ? audioPath : '',
        slowUploaded === 'ok' ? audioSlowPath : '',
      ]);
    }
    if (inserted.error.code === '23514') return 'invalid';
    if (bankUnavailable(inserted.error)) return 'unavailable';
    console.error(JSON.stringify({ exerciseBank: 'insert_failed', code: inserted.error.code ?? '' }));
    return 'error';
  }
  await trimListeningSlot(admin, {
    level: lesson.level,
    format: lesson.format,
    topic: lesson.topicValue,
    wordCount: lesson.wordCount,
    questionCount: lesson.questionCount,
  }, cap);
  return 'inserted';
}
