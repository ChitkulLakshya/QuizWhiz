"use client";

import { useState, useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { PushNotifications } from "@capacitor/push-notifications";
import { Camera } from "@capacitor/camera";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Check } from "lucide-react";
import { GameButton } from "@/components/game/parts";

interface OnboardingProps {
    onComplete: () => void;
}

const steps = [
    { id: "welcome", title: "Welcome to QuizWhiz", description: "Live quizzes with friends, or practice on your own." },
    { id: "realtime", title: "Everyone answers together", description: "Each player uses their own phone. Scores update after every question." },
    { id: "permissions", title: "Two optional extras", description: "You can change these later in your phone's settings." },
];

export default function MobileOnboarding({ onComplete }: OnboardingProps) {
    const [currentStep, setCurrentStep] = useState(0);
    const [permissions, setPermissions] = useState({
        notifications: false,
        camera: false,
    });

    const handleNext = async () => {
        Haptics.impact({ style: ImpactStyle.Light });

        if (currentStep < steps.length - 1) {
            setCurrentStep((prev) => prev + 1);
        } else {
            await completeOnboarding();
        }
    };

    const completeOnboarding = async () => {
        await Preferences.set({
            key: "onboarding_completed",
            value: "true",
        });
        onComplete();
    };

    const requestNotifications = async () => {
        try {
            const result = await PushNotifications.requestPermissions();
            if (result.receive === "granted") {
                PushNotifications.register();
                setPermissions((prev) => ({ ...prev, notifications: true }));
                Haptics.notification({ type: NotificationType.Success });
            }
        } catch (error) {
            console.error("Push notification error", error);
        }
    };

    const requestCamera = async () => {
        try {
            const result = await Camera.requestPermissions();
            if (result.camera === "granted") {
                setPermissions((prev) => ({ ...prev, camera: true }));
                Haptics.notification({ type: NotificationType.Success });
            }
        } catch (error) {
            console.error("Camera permission error", error);
        }
    };

    const step = steps[currentStep];
    const extras = [
        { name: "Notifications", on: permissions.notifications, ask: requestNotifications },
        { name: "Camera", on: permissions.camera, ask: requestCamera },
    ];

    return (
        <main className="fixed inset-0 z-[100] flex flex-col bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] font-display text-white">
            <div className="flex gap-2" aria-label={`Step ${currentStep + 1} of ${steps.length}`} role="img">
                {steps.map((s, i) => (
                    <span key={s.id} className={`h-1 flex-1 rounded-full transition-colors ${i <= currentStep ? "bg-primary" : "bg-white/10"}`} />
                ))}
            </div>
            <div key={step.id} className="flex flex-1 flex-col justify-end gap-3 pb-10 motion-safe:animate-in motion-safe:fade-in">
                <h1 className="text-balance text-5xl font-medium leading-none tracking-tight">{step.title}</h1>
                <p className="text-lg text-white/60">{step.description}</p>
                {step.id === "permissions" && (
                    <div className="mt-4 grid gap-3">
                        {extras.map(({ name, on, ask }) => (
                            <GameButton key={name} variant="secondary" size="lg" className="justify-between px-6 disabled:opacity-100" onClick={ask} disabled={on}>
                                {name} {on && <Check aria-label="Allowed" className="h-5 w-5 text-primary" />}
                            </GameButton>
                        ))}
                    </div>
                )}
            </div>
            <GameButton size="lg" arrow onClick={handleNext}>{currentStep === steps.length - 1 ? "Start" : "Next"}</GameButton>
        </main>
    );
}
