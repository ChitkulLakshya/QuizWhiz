'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from './nav-items';

export default function MobileNav() {
  const pathname = usePathname();
  const at = NAV_ITEMS.findIndex(({ match }) => match(pathname));
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="relative mx-auto flex max-w-md">
        <li
          aria-hidden
          className={cn('absolute left-0 top-0 h-0.5 bg-primary transition-transform duration-300 ease-out motion-reduce:transition-none', at < 0 && 'hidden')}
          style={{ width: `${100 / NAV_ITEMS.length}%`, transform: `translateX(${at * 100}%)` }}
        />
        {NAV_ITEMS.map(({ name, href, icon: Icon }, i) => (
          <li key={name} className="flex-1">
            <Link href={href} aria-current={i === at ? 'page' : undefined} className={cn('flex h-16 flex-col items-center justify-center gap-1 text-xs transition-colors', i === at ? 'text-white' : 'text-white/60')}>
              <Icon aria-hidden className="h-5 w-5" />
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
