import { forwardRef, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Circle, Diamond, Square, Triangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Standing } from '@/types/quiz';

export const AVATARS = ['🦊', '🐼', '🐸', '🦉', '🐙', '🦄', '🐯', '🐧', '🦖', '🐝', '🐳', '🤖'];

/** Same avatar every time for a given name, for players who never picked one. */
export const avatarFor = (name: string) =>
  AVATARS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATARS.length];

export function Avatar({ name, avatar, className }: { name: string; avatar?: string; className?: string }) {
  return (
    <span aria-hidden className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center text-2xl', className)}>
      {avatar || avatarFor(name)}
    </span>
  );
}

// --------------------------------------------------- buttons and controls

const VARIANTS = {
  primary: 'bg-primary text-black hover:bg-white',
  secondary: 'bg-white/10 text-white hover:bg-white/20',
  dark: 'text-white ring-1 ring-inset ring-white/20 hover:ring-white/60',
  /** On top of a lime area. */
  ink: 'bg-black text-white hover:bg-black/80',
};

interface ButtonLook {
  variant?: keyof typeof VARIANTS;
  size?: 'md' | 'lg';
  /** Adds an arrow that moves on hover, for buttons that lead somewhere. */
  arrow?: boolean;
}

const buttonClass = ({ variant = 'primary', size = 'md' }: ButtonLook, className?: string) =>
  cn(
    'group/button inline-flex select-none items-center justify-center gap-2 rounded-full text-center font-medium transition duration-200 active:scale-[0.97]',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:opacity-30',
    size === 'lg' ? 'min-h-14 px-8 text-lg' : 'min-h-11 px-5',
    VARIANTS[variant],
    className,
  );
const arrowIcon = <ArrowRight aria-hidden className="h-5 w-5 transition-transform duration-200 group-hover/button:translate-x-1" />;

export const GameButton = forwardRef<HTMLButtonElement, ButtonLook & ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ variant, size, arrow, className, type = 'button', children, ...props }, ref) => (
    <button ref={ref} type={type} className={buttonClass({ variant, size }, className)} {...props}>
      {children}
      {arrow && arrowIcon}
    </button>
  ),
);
GameButton.displayName = 'GameButton';

export function GameLink({ variant, size, arrow, className, children, ...props }: ButtonLook & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClass({ variant, size }, className)} {...props}>
      {children}
      {arrow && arrowIcon}
    </Link>
  );
}

/** Shared look of every text input, select and textarea. */
export const FIELD =
  'w-full rounded-2xl bg-white/[0.06] px-4 text-white outline-none transition placeholder:text-white/50 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary [&>option]:bg-[#141414]';

export function ErrorNote({ id, children, className }: { id?: string; children: ReactNode; className?: string }) {
  return <p id={id} role="alert" className={cn('rounded-2xl bg-magenta px-4 py-3 font-medium text-white', className)}>{children}</p>;
}

/** Six boxes drawn over one real input, so typing, pasting and autofill all work. */
export function CodeInput({ value, onChange, onLime, className, ...props }: { value: string; onChange: (code: string) => void; onLime?: boolean } & Omit<ComponentProps<'input'>, 'value' | 'onChange'>) {
  return (
    <span className={cn('group/code relative flex gap-1.5 text-3xl font-medium tabular-nums', className)}>
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            'flex h-[1.9em] min-w-0 flex-1 items-center justify-center rounded-2xl border-2 border-transparent transition-colors',
            onLime ? 'bg-black/10' : 'bg-white/[0.07]',
            i === 3 && 'ml-2',
            i === Math.min(value.length, 5) && (onLime ? 'group-focus-within/code:border-black' : 'group-focus-within/code:border-primary'),
          )}
        >
          {value[i]}
        </span>
      ))}
      <input
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
        {...props}
      />
    </span>
  );
}

/** One choice from a few. The marker slides to the chosen one. */
export function Segmented<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const at = options.findIndex((o) => o.value === value);
  return (
    <fieldset>
      <legend className="mb-2 text-white/60">{label}</legend>
      <div className="relative flex rounded-full bg-white/[0.06]">
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-full bg-white transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${100 / options.length}%`, transform: `translateX(${at * 100}%)` }}
        />
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn('relative min-h-12 flex-1 rounded-full font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', o.value === value ? 'text-black' : 'text-white/70 hover:text-white')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// ----------------------------------------------------------- answer tiles

const TILES = [
  { shape: Triangle, colour: 'text-primary', bar: 'bg-primary' },
  { shape: Diamond, colour: 'text-[#e0218a]', bar: 'bg-magenta' },
  { shape: Circle, colour: 'text-white', bar: 'bg-white' },
  { shape: Square, colour: 'text-white/60', bar: 'bg-white/40' },
];
export const tile = (index: number) => TILES[index % TILES.length];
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

/** Quiet until it means something: white when chosen, lime when right, magenta when wrong. */
export function AnswerTile({ index, text, onSelect, disabled, state = 'idle', className }: AnswerTileProps) {
  const { shape: Shape, colour } = tile(index);
  const content = (
    <>
      <Shape aria-hidden className={cn('h-5 w-5 shrink-0 lg:h-6 lg:w-6', (state === 'idle' || state === 'dimmed') && colour)} fill="currentColor" />
      <span className="min-w-0 flex-1 break-words text-left text-lg font-medium leading-snug lg:text-xl">
        <span className="sr-only">{letter(index)}: </span>
        {text}
      </span>
      {state === 'right' && <Check aria-label="Correct answer" className="h-6 w-6 shrink-0" strokeWidth={3} />}
      {state === 'wrong' && <X aria-label="Your answer, incorrect" className="h-6 w-6 shrink-0" strokeWidth={3} />}
      {onSelect && state === 'idle' && <kbd aria-hidden className="hidden font-sans text-base text-white/40 lg:block">{index + 1}</kbd>}
    </>
  );
  const classes = cn(
    'flex min-h-16 w-full items-center gap-4 rounded-2xl px-5 py-3 transition duration-200 max-lg:[@media(max-height:700px)]:min-h-12 max-lg:[@media(max-height:700px)]:py-2',
    { idle: 'bg-white/[0.07]', dimmed: 'bg-white/[0.04] opacity-40', chosen: 'bg-white text-black', right: 'bg-primary text-black', wrong: 'bg-magenta text-white' }[state],
    className,
  );
  if (!onSelect) return <div className={classes}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={state === 'chosen'}
      className={cn(classes, 'enabled:hover:bg-white/15 enabled:active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary')}
    >
      {content}
    </button>
  );
}

/**
 * Where a question and its answers go. Phone: answers under the thumb, question
 * in the space above. Laptop: question on the left, answers on the right.
 */
export function QuestionStage({ question, children }: { question: ReactNode; children: ReactNode }) {
  return (
    <div className="grid flex-1 grid-rows-[1fr_auto] gap-6 lg:grid-cols-2 lg:grid-rows-1 lg:items-center lg:gap-16 xl:gap-24">
      <div className="flex min-w-0 flex-col items-start justify-center gap-3 lg:gap-5">{question}</div>
      <div className="min-w-0 space-y-2 lg:space-y-3">{children}</div>
    </div>
  );
}
/** A result. Phone: colour fills the top, details below. Laptop: colour fills the left half. */
export function ResultStage({ good, headline, children }: { good: boolean; headline: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2">
      <div role="status" className={cn('flex min-h-[38dvh] flex-col justify-end gap-2 p-5 pb-8 text-xl font-medium motion-safe:animate-in motion-safe:fade-in lg:p-16', good ? 'bg-primary text-black' : 'bg-magenta text-white')}>
        {headline}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-8 p-5 pt-8 lg:justify-center lg:p-16">{children}</div>
    </div>
  );
}
export const RESULT_TITLE = 'text-balance text-6xl font-medium leading-none tracking-tight lg:text-8xl';
/** Longer questions are set smaller, so the answers stay on the screen. */
export const questionText = (text: string, onBigScreen = false) =>
  cn(
    'text-balance break-words font-medium leading-tight tracking-tight',
    text.length <= 70
      ? ['text-[1.75rem]', onBigScreen ? 'lg:text-7xl lg:leading-[1.05]' : 'lg:text-5xl lg:leading-[1.1]']
      : text.length <= 130
        ? ['text-2xl', onBigScreen ? 'lg:text-5xl lg:leading-[1.1]' : 'lg:text-4xl']
        : ['text-xl', onBigScreen ? 'lg:text-4xl' : 'lg:text-3xl'],
  );

export function ResultBars({ options, counts, correct }: { options: string[]; counts: number[]; correct: number }) {
  const max = Math.max(1, ...counts);
  return (
    <ol className="space-y-5">
      {options.map((option, i) => {
        const isRight = i === correct;
        return (
          <li key={i} className={cn(!isRight && 'text-white/60')}>
            <div className="flex items-baseline gap-3 text-lg font-medium">
              <span className="min-w-0 flex-1 break-words">
                {option}
                {isRight && <Check aria-label="Correct answer" className="ml-2 inline h-5 w-5 text-primary" strokeWidth={3} />}
              </span>
              <span className="tabular-nums">{counts[i] ?? 0}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className={cn('h-full rounded-full transition-[width] duration-700', isRight ? 'bg-primary' : 'bg-white/40')}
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

/** A thin line across the whole screen, with the seconds beside the question. */
export function TimerBar({ timeLeft, limitSec }: { timeLeft: number; limitSec: number }) {
  const seconds = Math.ceil(timeLeft / 1000);
  const urgent = seconds <= 5;
  return (
    <div role="timer" aria-label={`${seconds} seconds left`}>
      <div className="fixed inset-x-0 top-0 z-10 h-1 bg-white/10">
        <div
          className={cn('h-full origin-left transition-transform duration-100 ease-linear', urgent ? 'bg-magenta' : 'bg-primary')}
          style={{ transform: `scaleX(${timeLeft / (limitSec * 1000)})` }}
        />
      </div>
      <span className={cn('text-2xl font-medium tabular-nums lg:text-3xl', urgent ? 'text-[#ff4da6]' : 'text-primary')}>{seconds}</span>
    </div>
  );
}

export function GetReady({ leadLeft }: { leadLeft: number }) {
  const n = Math.max(1, Math.ceil(leadLeft / 1000));
  return (
    <div className="flex min-h-[18.75rem] flex-col justify-center gap-1" aria-live="polite">
      <span className="text-lg text-white/60">Answers unlock in</span>
      <span key={n} className="text-9xl font-medium leading-none tracking-tight text-primary motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
        {n}
      </span>
    </div>
  );
}

// -------------------------------------------------------------- standings

export function StandingsList({ rows, highlight, showGain = false }: { rows: Standing[]; highlight?: string; showGain?: boolean }) {
  if (rows.length === 0) return <p className="text-white/60">No players yet.</p>;
  return (
    <ol className="divide-y divide-white/10">
      {rows.map((r) => (
        <li key={r.id} className={cn('flex items-center gap-3 py-3 text-lg font-medium', r.id === highlight && 'text-primary')}>
          <span className="w-6 shrink-0 tabular-nums opacity-60">{r.rank}</span>
          <Avatar name={r.name} avatar={r.avatar} />
          <span className="min-w-0 flex-1 truncate">{r.name}</span>
          {showGain && r.gained > 0 && <span className="text-base tabular-nums opacity-60">+{r.gained.toLocaleString()}</span>}
          <span className="tabular-nums">{r.score.toLocaleString()}</span>
        </li>
      ))}
    </ol>
  );
}

const STEPS = [
  { order: 'order-2', height: 'h-44 lg:h-64', colours: 'bg-primary text-black', delay: '500ms' },
  { order: 'order-1', height: 'h-32 lg:h-44', colours: 'bg-white/20', delay: '250ms' },
  { order: 'order-3', height: 'h-24 lg:h-28', colours: 'bg-white/10', delay: '0ms' },
];

export function Podium({ standings }: { standings: Standing[] }) {
  const top = standings.slice(0, 3);
  return (
    <ol className="mx-auto flex w-full max-w-2xl items-end justify-center gap-2">
      {STEPS.map(({ order, height, colours, delay }, i) => {
        const p = top[i];
        if (!p) return null;
        return (
          <li
            key={p.id}
            className={cn('flex min-w-0 max-w-52 flex-1 flex-col items-center gap-2 motion-safe:animate-in motion-safe:slide-in-from-bottom-8 motion-safe:fade-in motion-safe:fill-mode-both motion-safe:duration-500', order)}
            style={{ animationDelay: delay }}
          >
            <Avatar name={p.name} avatar={p.avatar} className="h-12 w-12 text-4xl lg:h-16 lg:w-16 lg:text-5xl" />
            <span className="w-full truncate text-center text-lg font-medium">{p.name}</span>
            <div className={cn('flex w-full flex-col justify-between rounded-t-2xl p-4 font-medium', height, colours)}>
              <span className="text-4xl leading-none lg:text-5xl">{p.rank}</span>
              <span className="tabular-nums">{p.score.toLocaleString()}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ----------------------------------------------------------------- layout

export const PAGE_TITLE = 'text-balance text-4xl font-medium tracking-tight lg:text-6xl';

/** A titled block, set apart by a line and space rather than a box. */
export function Panel({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('border-t border-white/10 pt-6', className)}>
      {title && <h2 className="mb-4 text-xl font-medium tracking-tight">{title}</h2>}
      {children}
    </section>
  );
}

/** Settings-style block. Laptop: heading on the left, controls on the right. */
export function SplitPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-5 border-t border-white/10 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12 lg:py-12">
      <h2 className="text-xl font-medium tracking-tight lg:text-2xl">{title}</h2>
      <div className="min-w-0 max-w-xl">{children}</div>
    </section>
  );
}

export function FullScreenMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="flex min-h-[80dvh] flex-col justify-end gap-6 bg-background px-5 pb-10 text-white lg:items-center lg:justify-center lg:text-center">
      <h1 className="max-w-2xl text-balance text-4xl font-medium tracking-tight lg:text-6xl">{title}</h1>
      {children}
    </main>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <main className="flex min-h-[60dvh] items-center justify-center gap-3 bg-background text-white/60" role="status">
      <span aria-hidden className="h-2 w-2 rounded-full bg-primary motion-safe:animate-pulse" />
      {label}
    </main>
  );
}
