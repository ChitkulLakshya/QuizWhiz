import { useEffect, useRef } from 'react';

/** Keys 1-4 or A-D choose an answer. Pass 0 options to turn it off. */
export function useAnswerKeys(optionCount: number, onAnswer: (index: number) => void) {
  const handler = useRef(onAnswer);
  handler.current = onAnswer;
  useEffect(() => {
    if (!optionCount) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      const index = '1234'.includes(key) ? Number(key) - 1 : 'abcd'.indexOf(key);
      if (key.length === 1 && index >= 0 && index < optionCount) handler.current(index);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [optionCount]);
}
