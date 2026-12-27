import { FullScreenMessage, GameLink } from '@/components/game/parts';

export default function ComingSoonPage() {
  return (
    <FullScreenMessage title="Desktop apps aren't ready yet">
      <p className="max-w-md text-lg text-white/60">Versions for Windows, macOS and Linux are in development. QuizWhiz works in your browser today.</p>
      <GameLink href="/play" size="lg">Play in the browser</GameLink>
    </FullScreenMessage>
  );
}
