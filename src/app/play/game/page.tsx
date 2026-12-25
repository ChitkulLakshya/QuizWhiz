import { Suspense } from 'react';
import { Loading } from '@/components/game/parts';
import GameClient from './client';

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Loading game" />}>
      <GameClient />
    </Suspense>
  );
}
