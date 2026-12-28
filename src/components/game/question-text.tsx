import type { ReactNode } from 'react';
import { splitQuestion } from '@/lib/game/text';
import { cn } from '@/lib/utils';

/** Text in which `backticks` mark code. */
export function Inline({ children }: { children: string }): ReactNode {
  if (!children.includes('`')) return children;
  return children.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i} className="font-mono text-[0.9em]">{part}</code> : part));
}

/** Longer questions are set smaller, so the answers stay on the screen. */
const size = (length: number, onBigScreen: boolean) =>
  length <= 70
    ? ['text-[1.75rem]', onBigScreen ? 'lg:text-7xl lg:leading-[1.05]' : 'lg:text-5xl lg:leading-[1.1]']
    : length <= 130
      ? ['text-2xl', onBigScreen ? 'lg:text-5xl lg:leading-[1.1]' : 'lg:text-4xl']
      : ['text-xl', onBigScreen ? 'lg:text-4xl' : 'lg:text-3xl'];

/** The question as the heading of the screen, with its code below. */
export function QuestionHeading({ text, onBigScreen = false }: { text: string; onBigScreen?: boolean }) {
  const { prose, code } = splitQuestion(text);
  return (
    <>
      <h1 className={cn('max-w-6xl text-balance break-words font-medium leading-tight tracking-tight', size(code ? Infinity : prose.length, onBigScreen))}><Inline>{prose}</Inline></h1>
      {code && <Code className={onBigScreen ? 'lg:px-8 lg:py-6 lg:text-[min(1.5rem,2.6vh)]' : 'lg:p-6 lg:text-lg'}>{code}</Code>}
    </>
  );
}

/** Lines wrap rather than scroll sideways, so nothing is missed on a phone. */
export function Code({ children, className }: { children: string; className?: string }) {
  return <pre className={cn('w-full whitespace-pre-wrap break-words rounded-2xl bg-white/[0.06] p-4 font-mono text-[0.8125rem] leading-normal', className)}><code>{children}</code></pre>;
}

/** The question in a list of answers or a report. */
export function QuestionInList({ text, number }: { text: string; number?: number }) {
  const { prose, code } = splitQuestion(text);
  return (
    <>
      <p className="font-medium">{number && `${number}. `}<Inline>{prose}</Inline></p>
      {code && <Code className="my-2">{code}</Code>}
    </>
  );
}
