'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export interface TopicWord {
  id: string;
  name: string;
  size: number;
}

/** Counts from the number on show to the next one. */
function useCount(target: number) {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const start = performance.now();
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400;
    let frame = requestAnimationFrame(function step(now) {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      current.current = Math.round(from + (target - from) * (1 - (1 - t) ** 3));
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

/** Every topic, set as large words. Each one opens its quiz. */
/** `total` counts a question once, even if several topics share it. */
export function Topics({ topics, total }: { topics: TopicWord[]; total: number }) {
  const [over, setOver] = useState<TopicWord | null>(null);
  const count = useCount(over?.size ?? total);

  return (
    <section aria-labelledby="topics-title" className="arrive mx-auto max-w-[90rem] px-5 py-16 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-16 lg:px-8 lg:py-40">
      <div>
        <h2 id="topics-title" className="sr-only">{total.toLocaleString('en')} questions in {topics.length} topics</h2>
        <p aria-hidden className="text-6xl font-medium tabular-nums tracking-tight text-primary lg:sticky lg:top-28 lg:text-7xl">
          {count.toLocaleString('en')}
          <span className="mt-2 block text-lg tracking-normal text-white/60 lg:text-xl">{over ? `questions on ${over.name}` : `questions in ${topics.length} topics`}</span>
        </p>
      </div>
      <ul onPointerLeave={() => setOver(null)} className="mt-8 flex flex-wrap gap-x-5 lg:mt-0 lg:gap-x-10">
        {topics.map((t) => (
          <li key={t.id}>
            <Link
              href={`/play?topic=${t.id}`}
              prefetch={false}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(t)}
              onFocus={() => setOver(t)}
              onBlur={() => setOver(null)}
              className="inline-flex min-h-11 items-center text-2xl font-medium tracking-tight transition-colors hover:text-primary focus-visible:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:text-5xl lg:leading-[1.35] xl:text-6xl xl:leading-[1.35]"
            >
              {t.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
