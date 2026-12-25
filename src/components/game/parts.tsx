'use client';

import { forwardRef, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Circle, Diamond, Square, Triangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Standing } from '@/types/quiz';

export const AVATARS = ['🦊', '🐼', '🐸', '🦉', '🐙', '🦄', '🐯', '🐧', '🦖', '🐝', '🐳', '🤖'];

/** Same avatar every time for a given name, for players who never picked one. */
export const avatarFor = (name: string) =>
  AVATARS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATARS.length];

export function Avatar({ name, avatar, className }: { name: string; avatar?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl', className)}
    >
      {avatar || avatarFor(name)}
    </span>
  );
}

// ---------------------------------------------------------------- buttons

const VARIANTS = {
  primary: 'bg-primary text-black shadow-[0_5px_0_#7f9f00] hover:brightness-110',
  secondary: 'bg-white text-black shadow-[0_5px_0_#8a8a8a] hover:brightness-95',
  dark: 'bg-[#1c1c1c] text-white shadow-[0_5px_0_#000] ring-1 ring-inset ring-white/15 hover:bg-[#262626]',
};

interface ButtonLook {
  variant?: keyof typeof VARIANTS;
  size?: 'md' | 'lg';
}

const buttonClass = ({ variant = 'primary', size = 'md' }: ButtonLook, className?: string) =>
  cn(
    'inline-flex select-none items-center justify-center gap-2 rounded-xl text-center font-bold transition-[transform,box-shadow,filter] duration-75',
    'active:translate-y-[5px] active:shadow-none',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:opacity-40',
    size === 'lg' ? 'min-h-14 px-8 text-lg' : 'min-h-11 px-5 text-sm',
    VARIANTS[variant],
    className,
  );

/** Arcade-style button that physically presses down. */
export const GameButton = forwardRef<HTMLButtonElement, ButtonLook & ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ variant, size, className, type = 'button', ...props }, ref) => (
    <button ref={ref} type={type} className={buttonClass({ variant, size }, className)} {...props} />
  ),
);
GameButton.displayName = 'GameButton';

export function GameLink({ variant, size, className, ...props }: ButtonLook & ComponentProps<typeof Link>) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}

// ----------------------------------------------------------- answer tiles

const TILES = [
  { shape: Triangle, className: 'bg-primary text-black shadow-[0_6px_0_#7f9f00]', bar: 'bg-primary' },
  { shape: Diamond, className: 'bg-magenta text-white shadow-[0_6px_0_#6d0641]', bar: 'bg-magenta' },
  { shape: Circle, className: 'bg-white text-black shadow-[0_6px_0_#8a8a8a]', bar: 'bg-white' },
  {
    shape: Square,
    className: 'bg-[#1c1c1c] text-white ring-2 ring-inset ring-primary shadow-[0_6px_0_#4a5c00]',
    bar: 'bg-[#1c1c1c] ring-2 ring-inset ring-primary',
  },
];
const tile = (index: number) => TILES[index % TILES.length];
export const letter = (index: number) => String.fromCharCode(65 + index);

interface AnswerTileProps {
  index: number;
  text: string;
  onSelect?: () => void;
  disabled?: boolean;
  /** chosen: locked in. dimmed: another tile was chosen. right/wrong: after the reveal. */
  state?: 'idle' | 'chosen' | 'dimmed' | 'right' | 'wrong';
  className?: string;
}

/** Each option has its own colour, shape and letter, so colour is never the only cue. */
export function AnswerTile({ index, text, onSelect, disabled, state = 'idle', className }: AnswerTileProps) {
  const { shape: Shape, className: colours } = tile(index);
  const content = (
    <>
      <Shape aria-hidden className="h-6 w-6 shrink-0 md:h-8 md:w-8" fill="currentColor" />
      <span className="min-w-0 flex-1 break-words text-left text-lg font-bold leading-snug md:text-2xl">
        <span className="sr-only">{letter(index)}: </span>
        {text}
      </span>
      {state === 'right' && <Check aria-label="Correct answer" className="h-8 w-8 shrink-0" strokeWidth={4} />}
      {state === 'wrong' && <X aria-label="Your answer, incorrect" className="h-8 w-8 shrink-0" strokeWidth={4} />}
      {(state === 'idle' || state === 'dimmed') && (
        <kbd aria-hidden className="hidden rounded-md bg-black/15 px-2 py-0.5 font-mono text-sm font-bold md:block">
          {index + 1}
        </kbd>
      )}
    </>
  );
  const classes = cn(
    'flex min-h-20 w-full items-center gap-4 rounded-2xl px-5 py-4 transition duration-150 md:min-h-28 md:px-7',
    colours,
    (state === 'dimmed' || state === 'wrong') && 'opacity-35 saturate-50',
    state === 'chosen' && 'translate-y-[6px] outline outline-4 outline-offset-4 outline-white shadow-none',
    state === 'right' && 'outline outline-4 outline-offset-4 outline-primary',
    className,
  );
  if (!onSelect) return <div className={classes}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={state === 'chosen'}
      className={cn(
        classes,
        'enabled:hover:brightness-110 enabled:active:translate-y-[6px] enabled:active:shadow-none',
        'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white',
      )}
    >
      {content}
    </button>
  );
}

export function ResultBars({ options, counts, correct }: { options: string[]; counts: number[]; correct: number }) {
  const max = Math.max(1, ...counts);
  return (
    <ol className="space-y-3">
      {options.map((option, i) => {
        const { shape: Shape, bar } = tile(i);
        const isRight = i === correct;
        return (
          <li key={i} className={cn('rounded-2xl p-3', isRight ? 'bg-primary/10 ring-2 ring-primary' : 'bg-white/5')}>
            <div className="flex items-center gap-3">
              <Shape aria-hidden className={cn('h-5 w-5 shrink-0', isRight ? 'text-primary' : 'text-white/60')} fill="currentColor" />
              <span className={cn('min-w-0 flex-1 break-words font-bold', isRight ? 'text-white' : 'text-white/70')}>{option}</span>
              {isRight && <Check aria-label="Correct answer" className="h-5 w-5 shrink-0 text-primary" strokeWidth={4} />}
              <span className="w-8 text-right font-mono text-lg font-bold tabular-nums">{counts[i] ?? 0}</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-black/60">
              <div
                className={cn('h-full rounded-full transition-[width] duration-700', bar)}
                style={{ width: `${((counts[i] ?? 0) / max) * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ------------------------------------------------------------------ timer

export function TimerBar({ timeLeft, limitSec }: { timeLeft: number; limitSec: number }) {
  const seconds = Math.ceil(timeLeft / 1000);
  const urgent = seconds <= 5;
  return (
    <div className="flex items-center gap-4" role="timer" aria-label={`${seconds} seconds left`}>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
        <div
          className={cn('h-full origin-left rounded-full transition-transform duration-100 ease-linear', urgent ? 'bg-magenta' : 'bg-primary')}
          style={{ transform: `scaleX(${timeLeft / (limitSec * 1000)})` }}
        />
      </div>
      <span
        className={cn(
          'w-14 rounded-xl py-1 text-center font-archivo text-2xl tabular-nums',
          urgent ? 'bg-magenta text-white motion-safe:animate-pulse' : 'bg-primary text-black',
        )}
      >
        {seconds}
      </span>
    </div>
  );
}

export function GetReady({ leadLeft }: { leadLeft: number }) {
  const n = Math.max(1, Math.ceil(leadLeft / 1000));
  return (
    <div className="flex flex-col items-center gap-3 py-8" aria-live="polite">
      <span className="text-sm font-bold text-white/60">Answers unlock in</span>
      <span key={n} className="font-archivo text-8xl text-primary motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-300">
        {n}
      </span>
    </div>
  );
}

// -------------------------------------------------------------- standings

export function StandingsList({ rows, highlight, showGain = false }: { rows: Standing[]; highlight?: string; showGain?: boolean }) {
  if (rows.length === 0) return <p className="text-white/60">No players yet.</p>;
  return (
    <ol className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.id}
          className={cn(
            'flex items-center gap-3 rounded-2xl px-4 py-2.5',
            r.id === highlight ? 'bg-primary text-black' : 'bg-white/5',
          )}
        >
          <span className="w-7 shrink-0 font-archivo text-lg tabular-nums">{r.rank}</span>
          <Avatar name={r.name} avatar={r.avatar} className={r.id === highlight ? 'bg-black/10' : undefined} />
          <span className="min-w-0 flex-1 truncate font-bold">{r.name}</span>
          {showGain && r.gained > 0 && (
            <span className={cn('text-sm font-bold tabular-nums', r.id === highlight ? 'text-black/70' : 'text-primary')}>
              +{r.gained.toLocaleString()}
            </span>
          )}
          <span className="font-mono font-bold tabular-nums">{r.score.toLocaleString()}</span>
        </li>
      ))}
    </ol>
  );
}

const STEPS = [
  { place: 1, order: 'order-2', height: 'h-44 md:h-60', colours: 'bg-primary text-black', delay: '700ms' },
  { place: 2, order: 'order-1', height: 'h-32 md:h-44', colours: 'bg-white text-black', delay: '350ms' },
  { place: 3, order: 'order-3', height: 'h-24 md:h-32', colours: 'bg-magenta text-white', delay: '0ms' },
];

export function Podium({ standings }: { standings: Standing[] }) {
  const top = standings.slice(0, 3);
  return (
    <ol className="mx-auto flex w-full max-w-2xl items-end justify-center gap-3 md:gap-5">
      {STEPS.map(({ order, height, colours, delay }, i) => {
        const p = top[i];
        if (!p) return null;
        return (
          <li
            key={p.id}
            className={cn('flex min-w-0 max-w-52 flex-1 flex-col items-center gap-2 motion-safe:animate-in motion-safe:slide-in-from-bottom-16 motion-safe:fade-in motion-safe:fill-mode-both motion-safe:duration-500', order)}
            style={{ animationDelay: delay }}
          >
            <Avatar name={p.name} avatar={p.avatar} className={cn('h-14 w-14 text-3xl', i === 0 && 'h-20 w-20 text-5xl ring-4 ring-primary')} />
            <span className="w-full truncate text-center text-lg font-bold">{p.name}</span>
            <div className={cn('flex w-full flex-col items-center justify-between rounded-t-2xl px-2 py-4', height, colours)}>
              <span className="font-archivo text-4xl md:text-6xl">{p.rank}</span>
              <span className="font-mono font-bold tabular-nums">{p.score.toLocaleString()}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ----------------------------------------------------------------- layout

export function Panel({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-3xl bg-[#0e0e0e] p-5 ring-1 ring-inset ring-white/10 md:p-7', className)}>
      {title && <h2 className="mb-4 text-xl font-bold">{title}</h2>}
      {children}
    </section>
  );
}

export function FullScreenMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center text-white">
      <h1 className="max-w-xl font-archivo text-3xl md:text-5xl">{title}</h1>
      {children}
    </main>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <main className="flex min-h-[60dvh] flex-col items-center justify-center gap-5 bg-background text-white" role="status">
      <div className="flex gap-2">
        {TILES.map(({ shape: Shape }, i) => (
          <Shape
            key={i}
            aria-hidden
            fill="currentColor"
            className={cn('h-7 w-7 motion-safe:animate-bounce', ['text-primary', 'text-magenta', 'text-white', 'text-primary'][i])}
            style={{ animationDelay: `${i * 120}ms` }}
          />
        ))}
      </div>
      <span className="text-white/60">{label}</span>
    </main>
  );
}
