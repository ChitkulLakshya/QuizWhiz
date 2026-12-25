"use client";

import { useEffect, useState } from "react";
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import MobileOnboarding from "./MobileOnboarding";
import { isFullScreen } from "@/components/nav-items";

import { StatusBar, Style } from '@capacitor/status-bar';

export default function MobileWrapper({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const [isMobile, setIsMobile] = useState(false);
    const [isOnboardingComplete, setIsOnboardingComplete] = useState(false);
    // Only the packaged app waits, to decide whether to show onboarding.
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const checkPlatform = async () => {
            if (Capacitor.isNativePlatform()) {
                setIsMobile(true);
                setIsLoading(true);
                try {
                    await StatusBar.setStyle({ style: Style.Dark });
                    await StatusBar.setOverlaysWebView({ overlay: true });
                } catch (e) {
                    console.warn('StatusBar plugin not available or failed', e);
                }
                const { value } = await Preferences.get({ key: "hasCompletedOnboarding" });
                const { value: oldKey } = await Preferences.get({ key: "onboarding_completed" });

                if (value === "true" || oldKey === "true") {
                    setIsOnboardingComplete(true);
                }
            }
            setIsLoading(false);
        };

        checkPlatform();
    }, []);

    if (isLoading) {
        return null;
    }
    if (isMobile && !isOnboardingComplete) {
        return (
            <MobileOnboarding
                onComplete={() => setIsOnboardingComplete(true)}
            />
        );
    }
    return (
        <div className={clsx("min-h-[100dvh]", !isFullScreen(pathname) && "pb-24 md:pb-0", !isFullScreen(pathname) && pathname !== '/' && "pt-8 md:pt-24", pathname !== '/' && "font-display")}>
            {children}
        </div>
    );
}
