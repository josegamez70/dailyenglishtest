import { clearStashedShareWords, readStashedShareWords } from './shareGuest';
import { saveVocabularyWord } from './vocabularyStore';

/** Save words the guest asked to keep. A failed write stays in localStorage for the next visit. */
export async function saveStashedShareWords(): Promise<void> {
  const words = readStashedShareWords();
  if (!words.length) return;
  let failed = false;
  for (const word of words) {
    const saved = await saveVocabularyWord(word);
    if (!saved.ok) failed = true;
  }
  if (!failed) clearStashedShareWords();
}
