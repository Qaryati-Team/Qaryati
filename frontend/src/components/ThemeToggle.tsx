import { Moon, Sun } from 'lucide-react';
import type { Theme } from '../app/useTheme';
import { Button } from './ui';

export function ThemeToggle({
  theme,
  onToggle,
}: {
  theme: Theme;
  onToggle: () => void;
}) {
  const dark = theme === 'dark';
  const Icon = dark ? Sun : Moon;
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <Button
      variant="quiet"
      className="icon-button"
      aria-label={label}
      title={label}
      onClick={onToggle}
    >
      <Icon size={19} aria-hidden="true" />
    </Button>
  );
}
