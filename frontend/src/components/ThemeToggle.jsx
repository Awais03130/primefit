import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme.js';

/** Switches between light and dark mode. `withLabel` shows the words next to the icon. */
export default function ThemeToggle({ className = '', withLabel = false }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  const label = dark ? 'Light mode' : 'Dark mode';
  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggle}
      className={className || 'rounded-full p-2 text-steel hover:bg-brand-soft hover:text-brand'}
      aria-label={withLabel ? undefined : `Switch to ${label.toLowerCase()}`}
      title={withLabel ? undefined : `Switch to ${label.toLowerCase()}`}
    >
      <Icon className={withLabel ? 'h-[18px] w-[18px]' : 'h-4 w-4'} aria-hidden="true" />
      {withLabel && label}
    </button>
  );
}
