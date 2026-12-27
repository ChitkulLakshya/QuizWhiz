import QRCode from 'react-qr-code';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { tile } from '@/components/game/parts';
import type { Standing } from '@/types/quiz';

export type DemoStanding = Pick<Standing, 'id' | 'name' | 'avatar' | 'rank' | 'score'>;

export interface DemoQuestion {
  text: string;
  options: string[];
  correct: number;
}

export type View =
  | { kind: 'lobby'; players: { name: string; avatar: string }[] }
  | { kind: 'question'; question: DemoQuestion; answered: number; of: number }
  | { kind: 'reveal'; question: DemoQuestion; counts: number[]; standings: DemoStanding[] }
  | { kind: 'podium'; standings: DemoStanding[] };

const JOIN = 'quizwhiz-live.vercel.app/join';

/**
 * The host's big screen, drawn small. Every size is in em and the em follows the
 * width of the screen itself, so it looks the same on a phone and a laptop.
 */
export function Screen({ view, className }: { view: View; className?: string }) {
  return (
    <div className={cn('w-full [container-type:inline-size]', className)}>
      <div className="aspect-[16/10] overflow-hidden rounded-[3cqw] bg-[#101010] p-[5cqw] text-[3.5cqw] font-medium leading-tight ring-1 ring-inset ring-white/15">
        <div key={view.kind + ('question' in view ? view.question.text : '')} className="flex h-full flex-col motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
          {view.kind === 'lobby' && (
            <>
              <p className="text-white/60">Join at <span className="text-white">{JOIN}</span></p>
              <div className="flex flex-1 items-center justify-between gap-[1em]">
                <p className="whitespace-nowrap text-[4.1em] leading-none tracking-tighter text-primary">123 456</p>
                <div className="w-[6em] shrink-0 rounded-[0.5em] bg-white p-[0.5em]"><QRCode value={`https://${JOIN}`} size={128} className="h-auto w-full" /></div>
              </div>
              <ul className="flex flex-wrap gap-x-[1.2em] gap-y-[0.4em]">
                {view.players.map((p) => <li key={p.name}>{p.avatar} {p.name}</li>)}
              </ul>
            </>
          )}
          {view.kind === 'question' && (
            <>
              <p className="flex-1 text-balance text-[2em] tracking-tight">{view.question.text}</p>
              <ul className="grid grid-cols-2 gap-[0.5em]">
                {view.question.options.map((o, i) => {
                  const { shape: Shape, colour } = tile(i);
                  return (
                    <li key={o} className="flex items-center gap-[0.6em] rounded-[0.7em] bg-white/[0.07] px-[0.9em] py-[0.75em]">
                      <Shape aria-hidden className={cn('h-[1em] w-[1em] shrink-0', colour)} fill="currentColor" /> {o}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-[1em] text-right tabular-nums">{view.answered}<span className="text-white/60"> of {view.of} answered</span></p>
            </>
          )}
          {view.kind === 'reveal' && (
            <>
              <p className="flex-1 text-[1.5em] tracking-tight">{view.question.text}</p>
              <div className="grid grid-cols-2 gap-[2.5em]">
                <ul className="space-y-[0.7em]">
                  {view.question.options.map((o, i) => {
                    const right = i === view.question.correct;
                    return (
                      <li key={o} className={cn(!right && 'text-white/60')}>
                        <span className="flex justify-between">
                          <span>{o}{right && <Check aria-hidden className="ml-[0.3em] inline h-[1em] w-[1em] text-primary" strokeWidth={3} />}</span>
                          <span className="tabular-nums">{view.counts[i]}</span>
                        </span>
                        <span className="mt-[0.3em] block h-[0.3em] overflow-hidden rounded-full bg-white/10">
                          <span className={cn('block h-full rounded-full', right ? 'bg-primary' : 'bg-white/40')} style={{ width: `${(view.counts[i] / Math.max(1, ...view.counts)) * 100}%` }} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <ol className="flex flex-col justify-between">
                  {view.standings.map((r) => (
                    <li key={r.id} className={cn('flex gap-[0.6em]', r.id === 'you' && 'text-primary')}>
                      <span className="tabular-nums opacity-60">{r.rank}</span>
                      <span className="flex-1">{r.avatar} {r.name}</span>
                      <span className="tabular-nums">{r.score.toLocaleString('en')}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          )}
          {view.kind === 'podium' && (
            <>
              <p className="flex-1 text-[2em] tracking-tight">{view.standings[0].id === 'you' ? 'You win' : `${view.standings[0].name} wins`}</p>
              <ol className="flex items-end gap-[0.4em]">
                {[1, 0, 2].map((i) => {
                  const p = view.standings[i];
                  return (
                    <li key={p.id} className="flex-1 text-center">
                      <span className="block text-[1.8em]">{p.avatar}</span>{p.name}
                      <span className={cn('mt-[0.4em] flex justify-between rounded-t-[0.6em] p-[0.7em] text-left', ['h-[8em] bg-primary text-black', 'h-[5.5em] bg-white/20', 'h-[3.5em] bg-white/10'][i])}>
                        <span className="text-[1.5em] leading-none">{p.rank}</span>
                        <span className="tabular-nums">{p.score.toLocaleString('en')}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
