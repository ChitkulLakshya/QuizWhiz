import { Suspense } from 'react';
import { Loading } from '@/components/game/parts';
import ReportClient from './client';

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReportClient />
    </Suspense>
  );
}
