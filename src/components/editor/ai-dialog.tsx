'use client';

import { useState } from 'react';
import { generateQuestions } from '@/lib/ai-client';
import type { Difficulty } from '@/lib/game/questions';
import type { NewQuestion } from '@/types/quiz';
import { GameButton } from '@/components/game/parts';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

const FIELD = 'w-full rounded-xl bg-white/[0.07] px-4 outline-none ring-1 ring-inset ring-white/15 focus-visible:ring-2 focus-visible:ring-primary [&>option]:bg-[#141414]';

interface AiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  maxCount: number;
  onQuestions: (questions: NewQuestion[], topic: string) => void;
}

export function AiDialog({ open, onOpenChange, maxCount, onQuestions }: AiDialogProps) {
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [style, setStyle] = useState<'multiple' | 'boolean' | 'mixed'>('multiple');
  const [count, setCount] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const questions = await generateQuestions({
        topic: topic.trim() || 'The notes provided',
        difficulty,
        style,
        count: Math.min(count, maxCount),
        ...(notes.trim() ? { sourceText: notes.trim() } : {}),
      });
      onQuestions(questions, topic.trim());
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Question generation failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto rounded-3xl border-white/10 bg-[#0e0e0e] font-display p-6 text-white">
        <DialogTitle className="font-archivo text-2xl font-normal">Write with AI</DialogTitle>
        <DialogDescription className="text-white/60">New questions are added to the end of your quiz.</DialogDescription>
        <form onSubmit={submit} className="space-y-4">
          <label className="block font-bold">
            Topic
            <input value={topic} maxLength={120} onChange={(e) => setTopic(e.target.value)} className={`${FIELD} mt-2 h-12`} />
          </label>
          <label className="block font-bold">
            Notes or article <span className="font-normal text-white/60">(optional)</span>
            <textarea value={notes} maxLength={12000} rows={5} onChange={(e) => setNotes(e.target.value)} className={`${FIELD} mt-2 py-3 font-normal`} />
          </label>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <label className="font-bold">
              Difficulty
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} className={`${FIELD} mt-2 h-12`}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <label className="font-bold">
              Questions
              <select value={count} onChange={(e) => setCount(Number(e.target.value))} className={`${FIELD} mt-2 h-12`}>
                {[3, 5, 10, 15, 20].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="col-span-2 font-bold sm:col-span-1">
              Type
              <select value={style} onChange={(e) => setStyle(e.target.value as typeof style)} className={`${FIELD} mt-2 h-12`}>
                <option value="multiple">4 answers</option>
                <option value="boolean">True or false</option>
                <option value="mixed">A mix</option>
              </select>
            </label>
          </div>
          {error && <p role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold">{error}</p>}
          <GameButton type="submit" size="lg" className="w-full" disabled={busy || (!topic.trim() && !notes.trim())}>
            {busy ? 'Writing questions...' : 'Write questions'}
          </GameButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}
