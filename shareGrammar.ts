import {
  gradeGrammarItem,
  grammarShownAnswer,
  normalizeTypedAnswer,
  type GrammarItem,
  type ItemGrade,
} from './grammarSet.ts';

/** A grammar item stored on a public share. Invalid rows stay on the old player. */
export function grammarItemFromShare(item: Record<string, unknown>): GrammarItem | null {
  const prompt = typeof item.prompt === 'string' ? item.prompt : '';
  const explanation = typeof item.explanation === 'string' ? item.explanation : '';
  if (!prompt) return null;
  if (item.kind === 'order' && Array.isArray(item.chunks)) {
    const chunks = item.chunks.map((chunk) => String(chunk)).filter((chunk) => chunk.length > 0);
    if (chunks.length < 2) return null;
    return { kind: 'order', prompt, chunks, explanation };
  }
  if (item.kind === 'rewrite') {
    const keyword = typeof item.keyword === 'string' ? item.keyword : '';
    const correctAnswer = typeof item.correctAnswer === 'string' ? item.correctAnswer : '';
    if (!keyword || !correctAnswer) return null;
    return { kind: 'rewrite', format: 'transform', prompt, keyword, correctAnswer, explanation };
  }
  if (item.kind === 'match' && Array.isArray(item.left) && Array.isArray(item.right)) {
    const left = item.left.map((part) => String(part)).filter((part) => part.length > 0);
    const right = item.right.map((part) => String(part)).filter((part) => part.length > 0);
    if (left.length < 2 || left.length !== right.length) return null;
    return { kind: 'match', format: 'match', prompt, left, right, explanation };
  }
  if (item.kind === 'choice' || Array.isArray(item.options)) {
    const options = Array.isArray(item.options)
      ? item.options.map((option) => String(option)).filter((option) => option.length > 0)
      : [];
    const correctAnswer = typeof item.correctAnswer === 'string' ? item.correctAnswer : '';
    if (options.length < 2 || !options.includes(correctAnswer)) return null;
    const format = item.format === 'correct' || item.format === 'error' ? item.format : undefined;
    return { kind: 'choice', ...(format ? { format } : {}), prompt, options, correctAnswer, explanation };
  }
  return null;
}

/** Order and match answers stay as lists, so two different sequences cannot look the same. */
export function encodeGrammarAnswer(item: GrammarItem, answer: string | readonly string[]): string {
  if (item.kind === 'order' || item.kind === 'match') {
    const parts = Array.isArray(answer) ? answer.map((part) => String(part)) : [];
    return JSON.stringify(parts);
  }
  return typeof answer === 'string' ? answer : String(answer[0] ?? '');
}

export function decodeGrammarAnswer(item: GrammarItem, encoded: string): string | string[] {
  if (item.kind === 'order' || item.kind === 'match') {
    try {
      const parsed = JSON.parse(encoded) as unknown;
      if (Array.isArray(parsed) && parsed.every((part) => typeof part === 'string')) return parsed;
    } catch {
      /* A blank or older string is an empty attempt. */
    }
    return [];
  }
  return encoded;
}

export function gradeShareGrammar(item: GrammarItem, encoded: string): ItemGrade {
  return gradeGrammarItem(item, decodeGrammarAnswer(item, encoded));
}

type ShareStep = {
  grammar?: GrammarItem;
  typed?: boolean;
  answer: string;
};

export function answerMatchesShareStep(step: ShareStep, given: string): boolean {
  if (step.grammar) return gradeShareGrammar(step.grammar, given).correct;
  if (step.typed) return normalizeTypedAnswer(given) === normalizeTypedAnswer(step.answer);
  return given === step.answer;
}

export function shareStepUserAnswer(step: ShareStep, given: string): string {
  if (!step.grammar) return given;
  return gradeShareGrammar(step.grammar, given).userAnswer;
}

export function shareStepCorrectAnswer(step: ShareStep): string {
  if (!step.grammar) return step.answer;
  return grammarShownAnswer(step.grammar);
}

/** Same wording as the logged-in grammar exercise. */
export function shareFeedbackLine(step: ShareStep, given: string): string {
  if (step.grammar) {
    const grade = gradeShareGrammar(step.grammar, given);
    if (grade.correct) return 'Correct.';
    if (step.grammar.kind === 'choice') {
      return grade.correctAnswer ? `Incorrect. The answer is ${grade.correctAnswer}.` : 'Incorrect.';
    }
    return `Incorrect. ${grade.correctAnswer}`;
  }
  return answerMatchesShareStep(step, given) ? 'Correct.' : `Incorrect. The answer is ${step.answer}.`;
}
