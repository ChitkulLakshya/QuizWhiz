import { useId } from 'react';
import { Switch } from '@/components/ui/switch';
import type { GameSettings } from '@/types/quiz';

const OPTIONS: { key: keyof GameSettings; label: string; hint: string }[] = [
  { key: 'speedBonus', label: 'Faster answers score more', hint: 'Turn off to reward accuracy only.' },
  { key: 'streakBonus', label: 'Streak bonus', hint: 'Extra points for correct answers in a row.' },
  { key: 'lateJoin', label: 'Allow late joining', hint: 'Players can enter after the game starts.' },
  { key: 'autoAdvance', label: 'Move on automatically', hint: 'Shows each result for 8 seconds.' },
];

export function SettingsToggles({ value, onChange }: { value: GameSettings; onChange: (s: GameSettings) => void }) {
  const id = useId();
  return (
    <ul className="space-y-4">
      {OPTIONS.map(({ key, label, hint }) => (
        <li key={key} className="flex items-center justify-between gap-4">
          <label htmlFor={`${id}-${key}`} className="cursor-pointer">
            <span className="block font-bold">{label}</span>
            <span className="text-sm text-white/60">{hint}</span>
          </label>
          <Switch id={`${id}-${key}`} checked={value[key]} onCheckedChange={(on) => onChange({ ...value, [key]: on })} />
        </li>
      ))}
    </ul>
  );
}
