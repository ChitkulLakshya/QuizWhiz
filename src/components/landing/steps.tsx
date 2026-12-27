'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Screen, type DemoQuestion, type DemoStanding, type View } from './screen';

const QUESTION: DemoQuestion = { text: 'Which ocean is the deepest?', options: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], correct: 2 };
const row = (rank: number, name: string, avatar: string, score: number): DemoStanding => ({ id: name, name, avatar, rank, score });
const SCORES = [row(1, 'Maya', '🦊', 2870), row(2, 'Sam', '🐸', 2610), row(3, 'Leo', '🐙', 1940), row(4, 'Noor', '🦉', 1820)];

const STEPS: { title: string; text: string; view: View }[] = [
  {
    title: 'Share the code',
    text: 'People type six digits or scan the square. No app and no account.',
    view: { kind: 'lobby', players: SCORES.map(({ name, avatar }) => ({ name, avatar: avatar! })) },
  },
  {
    title: 'Everyone answers',
    text: 'The question reaches every phone together. A faster right answer scores more.',
    view: { kind: 'question', question: QUESTION, answered: 3, of: 4 },
  },
  {
    title: 'See who knew it',
    text: 'After each question: the answer, how the room voted and the scores so far.',
    view: { kind: 'reveal', question: QUESTION, counts: [1, 0, 3, 0], standings: SCORES },
  },
  {
    title: 'Crown the winner',
    text: 'Play again, or open the report to see which questions were hard.',
    view: { kind: 'podium', standings: SCORES },
  },
];

/** Phone: swipe through the steps. Laptop: the screen stays put while the steps scroll past. */
export function Steps() {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(items.current.indexOf(e.target as HTMLLIElement))),
      { rootMargin: '-50% 0px -50% 0px' }, // Whichever step crosses the middle of the window.
    );
    items.current.forEach((el) => el && seen.observe(el));
    return () => seen.disconnect();
  }, []);

  return (
    <section aria-labelledby="steps-title" className="mx-auto max-w-[90rem] py-16 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-24 lg:px-8 lg:py-0">
      <h2 id="steps-title" className="px-5 text-4xl font-medium tracking-tight lg:sr-only">How a game runs</h2>
      <div aria-hidden className="sticky top-16 hidden h-[calc(100dvh-4rem)] items-center lg:flex">
        <Screen view={STEPS[active].view} />
      </div>
      <ol tabIndex={0} aria-labelledby="steps-title" className="scrollbar-hide mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:mt-0 lg:block lg:overflow-visible lg:px-0">
        {STEPS.map(({ title, text, view }, i) => (
          <li
            key={title}
            ref={(el) => { items.current[i] = el; }}
            className={cn('w-[86%] shrink-0 snap-start transition-opacity duration-500 sm:w-[28rem] lg:flex lg:min-h-[75dvh] lg:w-auto lg:flex-col lg:justify-center', i !== active && 'lg:opacity-30')}
          >
            <div aria-hidden className="lg:hidden"><Screen view={view} /></div>
            <h3 className="mt-5 text-2xl font-medium tracking-tight lg:mt-0 lg:text-6xl">{title}</h3>
            <p className="mt-1 max-w-sm text-lg text-white/60 lg:mt-4 lg:text-xl">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
