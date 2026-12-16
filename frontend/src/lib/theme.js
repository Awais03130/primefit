import { useSyncExternalStore } from 'react';

// Light or dark mode. Follows the device until the person picks one, then remembers it in
// this browser. index.html applies the same choice before the first paint.
const KEY = 'primefit.theme';
const COLORS = { light: '#F5F6F2', dark: '#0D0F15' };
const listeners = new Set();

function stored() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

const media = () => window.matchMedia?.('(prefers-color-scheme: dark)');
const systemTheme = () => (media()?.matches ? 'dark' : 'light');

let current = typeof window === 'undefined' ? 'light' : stored() || systemTheme();

function apply(theme) {
  current = theme;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  apply(current);
  // Follow the device's setting while the person has not chosen one.
  media()?.addEventListener('change', () => {
    if (!stored()) apply(systemTheme());
  });
}

export function toggleTheme() {
  const next = current === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  apply(next);
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => current, () => 'light');
  return { theme, toggle: toggleTheme };
}
