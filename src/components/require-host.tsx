'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { User } from 'firebase/auth';
import { useUser } from '@/hooks/use-user';
import { Loading } from '@/components/game/parts';

/** Saved quizzes need a real account. firestore.rules enforce who owns what. */
export function RequireHost({ children }: { children: (user: User) => ReactNode }) {
  const user = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = !!user && !user.isAnonymous;
  useEffect(() => {
    if (user !== undefined && !allowed) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname + window.location.search)}`);
    }
  }, [user, allowed, pathname, router]);
  return allowed ? <>{children(user)}</> : <Loading />;
}
