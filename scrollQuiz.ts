import { useEffect, useRef } from 'react';

export const QUIZ_QUESTION_GAP = 12;

/** Distance from the top of the document to place a question under the sticky bar. */
export function quizScrollTop(elementTop: number, scrollY: number, headerHeight: number, gap = QUIZ_QUESTION_GAP): number {
  return Math.max(0, elementTop + scrollY - headerHeight - gap);
}

/** Bottom edge of a top bar. Full-height side panels are not bars. */
export function headerBarBottom(rect: { top: number; bottom: number; height: number }, viewportHeight: number): number | null {
  if (rect.top > 1 || rect.bottom <= 0 || rect.height < 24) return null;
  if (rect.height > viewportHeight * 0.45) return null;
  return rect.bottom;
}

export function stickyHeaderHeight(doc: Document = document, viewportHeight = window.innerHeight): number {
  const nodes = doc.querySelectorAll<HTMLElement>('.app-header, header, .sticky');
  let height = 0;
  for (const node of nodes) {
    const position = getComputedStyle(node).position;
    if (position !== 'sticky' && position !== 'fixed') continue;
    const bottom = headerBarBottom(node.getBoundingClientRect(), viewportHeight);
    if (bottom != null) height = Math.max(height, bottom);
  }
  return height;
}

export function scrollToQuizQuestion(element: HTMLElement | null): void {
  if (!element || typeof window === 'undefined') return;
  const rect = element.getBoundingClientRect();
  const top = quizScrollTop(rect.top, window.scrollY, stickyHeaderHeight());
  window.scrollTo({ top, left: 0, behavior: 'auto' });
}

/** Call before the question index changes. The scroll runs after the feedback dialog unlocks the page. */
export function useQuizQuestionAnchor<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const pending = useRef(0);
  useEffect(() => {
    if (pending.current === 0) return undefined;
    const token = pending.current;
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => {
        if (pending.current !== token) return;
        pending.current = 0;
        scrollToQuizQuestion(ref.current);
      });
    });
    return () => {
      window.cancelAnimationFrame(outer);
      window.cancelAnimationFrame(inner);
    };
  });
  return {
    ref,
    scrollNext() {
      pending.current += 1;
    },
  };
}
