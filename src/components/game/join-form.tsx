'use client';

import { useState } from 'react';
import { JoinError, joinGame } from '@/lib/game/engine';
import type { Quiz } from '@/types/quiz';
import { cn } from '@/lib/utils';
import { AVATARS, GameButton } from './parts';

const NAME_KEY = 'quizwhiz:name';
const AVATAR_KEY = 'quizwhiz:avatar';
const recall = (key: string) => {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
};

/** Nickname and avatar. Used on /join, for direct links and for hosts who play along. */
export function JoinForm({ quiz, onJoined, label = 'Join game' }: { quiz: Quiz; onJoined: (uid: string) => void; label?: string }) {
  const [name, setName] = useState(() => recall(NAME_KEY));
  const [avatar, setAvatar] = useState(
    () => recall(AVATAR_KEY) || AVATARS[Math.floor(Math.random() * AVATARS.length)],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const uid = await joinGame(quiz, name, avatar);
      try {
        localStorage.setItem(NAME_KEY, name.trim());
        localStorage.setItem(AVATAR_KEY, avatar);
      } catch {
        // Private browsing: the nickname just isn't remembered.
      }
      onJoined(uid);
    } catch (err) {
      console.error('Join failed', err);
      setError(err instanceof JoinError ? err.message : "Couldn't join. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="w-full space-y-5 text-left">
      <div>
        <label htmlFor="nickname" className="mb-2 block font-bold">
          Nickname
        </label>
        <input
          id="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          autoComplete="off"
          autoFocus
          className="h-14 w-full rounded-xl bg-white px-5 text-xl font-bold text-black outline-none focus-visible:ring-4 focus-visible:ring-primary"
        />
      </div>
      <fieldset>
        <legend className="mb-2 font-bold">Avatar</legend>
        <div className="grid grid-cols-6 gap-2">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              aria-label={`Avatar ${a}`}
              aria-pressed={a === avatar}
              onClick={() => setAvatar(a)}
              className={cn(
                'flex aspect-square items-center justify-center rounded-xl text-2xl transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                a === avatar ? 'bg-primary' : 'bg-white/10 hover:bg-white/20',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold text-white">
          {error}
        </p>
      )}
      <GameButton type="submit" size="lg" className="w-full" disabled={busy || !name.trim()}>
        {busy ? 'Joining...' : label}
      </GameButton>
    </form>
  );
}
