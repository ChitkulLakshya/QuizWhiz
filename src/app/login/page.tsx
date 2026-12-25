import { Suspense } from 'react';
import { Loading } from '@/components/game/parts';
import LoginClient from './client';

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <LoginClient />
    </Suspense>
  );
}
