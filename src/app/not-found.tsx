import { FullScreenMessage, GameLink } from '@/components/game/parts';

export default function NotFound() {
  return (
    <FullScreenMessage title="This page doesn't exist">
      <GameLink href="/" size="lg">Back to home</GameLink>
    </FullScreenMessage>
  );
}
