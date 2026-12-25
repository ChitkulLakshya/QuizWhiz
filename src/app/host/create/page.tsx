import { Suspense } from 'react';
import { Loading } from '@/components/game/parts';
import EditorClient from './client';

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <EditorClient />
    </Suspense>
  );
}
