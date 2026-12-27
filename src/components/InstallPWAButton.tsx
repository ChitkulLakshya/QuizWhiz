'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Appears only when the browser says the site can be installed. */
export default function InstallPWAButton() {
  const [offer, setOffer] = useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault();
      setOffer(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', keep);
    return () => window.removeEventListener('beforeinstallprompt', keep);
  }, []);
  if (!offer) return null;
  return (
    <button
      onClick={async () => {
        offer.prompt();
        await offer.userChoice;
        setOffer(null);
      }}
      className="min-h-11 transition-colors hover:text-white"
    >
      Install app
    </button>
  );
}
