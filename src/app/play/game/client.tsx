'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { subscribeToQuiz } from '@/lib/firebase-service';
import { useUser } from '@/hooks/use-user';
import type { Quiz } from '@/types/quiz';
import { FullScreenMessage, GameButton, Loading } from '@/components/game/parts';
import { HostGame } from '@/components/game/host-game';
import { PlayerGame } from '@/components/game/player-game';

/** One address for a game: its owner hosts, everyone else plays. */
export default function GameClient() {
  const quizId = useSearchParams().get('quizId');
  const user = useUser();
  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!quizId) {
      setQuiz(null);
      return;
    }
    return subscribeToQuiz(quizId, setQuiz, (error) => {
      console.error('Game listener failed', error);
      setFailed(true);
    });
  }, [quizId]);

  if (failed) {
    return (
      <FullScreenMessage title="The connection to this game was lost">
        <GameButton size="lg" onClick={() => window.location.reload()}>Reconnect</GameButton>
      </FullScreenMessage>
    );
  }
  if (user === undefined || quiz === undefined) return <Loading label="Loading game" />;
  if (!quiz) {
    return (
      <FullScreenMessage title="This game doesn't exist">
        <Link href="/join" className="font-medium text-primary underline underline-offset-4">Enter a game code</Link>
      </FullScreenMessage>
    );
  }
  return user && quiz.ownerId === user.uid ? <HostGame quiz={quiz} uid={user.uid} /> : <PlayerGame quiz={quiz} uid={user?.uid ?? null} />;
}
