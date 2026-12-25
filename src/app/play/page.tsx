'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Atom, BookOpen, Calculator, Car, Clapperboard, Cpu, Dices, Dribbble, Gamepad2, Globe, Landmark, Lightbulb,
  Music, Palette, PawPrint, Scale, Sparkles, Star, Swords, Tv, type LucideIcon,
} from 'lucide-react';
import { TRIVIA_CATEGORIES as C, fetchTrivia } from '@/lib/trivia-service';
import { generateQuestions } from '@/lib/ai-client';
import { createQuiz } from '@/lib/firebase-service';
import { DEFAULT_SETTINGS } from '@/lib/game/scoring';
import type { Difficulty } from '@/lib/game/questions';
import type { NewQuestion } from '@/types/quiz';
import { cn } from '@/lib/utils';
import { GameButton } from '@/components/game/parts';
import { SoloGame } from '@/components/game/solo-game';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

interface Topic {
  name: string;
  icon: LucideIcon;
  /** Without a category, the AI writes the questions. */
  category?: number;
}

const TOPICS: Topic[] = [
  { name: 'General knowledge', icon: Lightbulb, category: C.GENERAL_KNOWLEDGE },
  { name: 'Science and nature', icon: Atom, category: C.SCIENCE_NATURE },
  { name: 'Geography', icon: Globe, category: C.GEOGRAPHY },
  { name: 'History', icon: Landmark, category: C.HISTORY },
  { name: 'Movies', icon: Clapperboard, category: C.MOVIES },
  { name: 'TV shows', icon: Tv, category: C.TV },
  { name: 'Music', icon: Music, category: C.MUSIC },
  { name: 'Video games', icon: Gamepad2, category: C.VIDEO_GAMES },
  { name: 'Sports', icon: Dribbble, category: C.SPORTS },
  { name: 'Computers', icon: Cpu, category: C.COMPUTERS },
  { name: 'Maths', icon: Calculator, category: C.MATHEMATICS },
  { name: 'Books', icon: BookOpen, category: C.BOOKS },
  { name: 'Mythology', icon: Swords, category: C.MYTHOLOGY },
  { name: 'Animals', icon: PawPrint, category: C.ANIMALS },
  { name: 'Anime', icon: Star, category: C.ANIME },
  { name: 'Art', icon: Palette, category: C.ART },
  { name: 'Politics', icon: Scale, category: C.POLITICS },
  { name: 'Board games', icon: Dices, category: C.BOARD_GAMES },
  { name: 'Vehicles', icon: Car, category: C.VEHICLES },
];

const TINTS = ['group-hover:bg-primary group-hover:text-black', 'group-hover:bg-magenta group-hover:text-white', 'group-hover:bg-white group-hover:text-black'];
const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];
const COUNTS = [5, 10, 15].map((n) => ({ value: n, label: String(n) }));

export default function PlayPage() {
  const router = useRouter();
  const [custom, setCustom] = useState('');
  const [topic, setTopic] = useState<Topic | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState<'solo' | 'live' | null>(null);
  const [error, setError] = useState('');
  const [solo, setSolo] = useState<{ topic: Topic; questions: NewQuestion[]; round: number } | null>(null);

  const load = (t: Topic) =>
    t.category ? fetchTrivia(t.category, count, difficulty) : generateQuestions({ topic: t.name, difficulty, count });

  const start = async (t: Topic, mode: 'solo' | 'live') => {
    setBusy(mode);
    setError('');
    try {
      const questions = await load(t);
      if (mode === 'solo') {
        setSolo((s) => ({ topic: t, questions, round: (s?.round ?? 0) + 1 }));
        setTopic(null);
      } else {
        const id = await createQuiz({
          title: t.name,
          description: '',
          settings: DEFAULT_SETTINGS,
          questions,
          source: t.category ? 'api' : 'ai',
        });
        router.push(`/play/game?quizId=${id}`);
        return; // Keep the dialog busy until the game opens.
      }
    } catch (err) {
      console.error('Could not start', err);
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setTopic(t);
      setSolo(null);
    }
    setBusy(null);
  };

  if (solo) {
    return (
      <SoloGame
        key={solo.round}
        title={solo.topic.name}
        questions={solo.questions}
        onExit={() => setSolo(null)}
        onAgain={() => { setTopic(solo.topic); setSolo(null); }}
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-12 text-white md:px-8">
      <h1 className="font-archivo text-4xl md:text-6xl">Pick a topic</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (custom.trim()) setTopic({ name: custom.trim(), icon: Sparkles });
        }}
        className="mt-8 rounded-3xl bg-[#0e0e0e] p-5 ring-1 ring-inset ring-primary/40 md:p-7"
      >
        <label htmlFor="custom-topic" className="flex items-center gap-2 text-lg font-bold">
          <Sparkles aria-hidden className="h-5 w-5 text-primary" /> Quiz me on anything
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            id="custom-topic"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            maxLength={120}
            placeholder="Volcanoes, 90s cartoons, Python basics"
            className="h-14 w-full min-w-0 rounded-xl sm:flex-1 bg-white px-5 text-lg text-black outline-none placeholder:text-black/50 focus-visible:ring-4 focus-visible:ring-primary"
          />
          <GameButton type="submit" size="lg" className="shrink-0" disabled={!custom.trim()}>Write my quiz</GameButton>
        </div>
      </form>

      <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {TOPICS.map((t, i) => (
          <li key={t.name}>
            <button
              onClick={() => { setError(''); setTopic(t); }}
              className="group flex h-full min-h-32 w-full flex-col justify-between gap-5 rounded-3xl bg-[#0e0e0e] p-4 text-left ring-1 ring-inset ring-white/10 transition hover:ring-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary md:min-h-36 md:p-5"
            >
              <span className={cn('flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 transition-colors', TINTS[i % 3])}>
                <t.icon aria-hidden className="h-6 w-6" />
              </span>
              <span className="text-lg font-bold leading-tight">{t.name}</span>
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={!!topic} onOpenChange={(open) => !open && !busy && setTopic(null)}>
        <DialogContent className="max-w-md rounded-3xl border-white/10 bg-[#0e0e0e] font-display p-6 text-white">
          <DialogTitle className="break-words pr-6 font-archivo text-2xl font-normal leading-tight">{topic?.name}</DialogTitle>
          <DialogDescription className="text-white/60">
            {topic?.category ? 'Questions come from Open Trivia DB.' : 'Questions are written by AI, so check anything that surprises you.'}
          </DialogDescription>
          <Choice label="Difficulty" options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} />
          <Choice label="Questions" options={COUNTS} value={count} onChange={setCount} />
          {error && <p role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold">{error}</p>}
          <div className="grid gap-4 pt-2">
            <GameButton size="lg" disabled={!!busy} onClick={() => start(topic!, 'solo')}>
              {busy === 'solo' ? 'Getting questions...' : 'Practise alone'}
            </GameButton>
            <GameButton size="lg" variant="secondary" disabled={!!busy} onClick={() => start(topic!, 'live')}>
              {busy === 'live' ? 'Opening a game...' : 'Play with friends'}
            </GameButton>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn('min-h-12 rounded-xl font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', o.value === value ? 'bg-primary text-black' : 'bg-white/10 hover:bg-white/20')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
