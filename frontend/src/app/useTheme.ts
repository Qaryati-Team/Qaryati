import { useState } from 'react';

export type Theme = 'light' | 'dark';

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    const root = document.documentElement;
    root.dataset.theme = next;

    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    const color = meta?.dataset[next];
    if (meta && color) meta.content = color;
    setTheme(next);

    try {
      const key = root.dataset.themeStorageKey;
      if (key) localStorage.setItem(key, next);
    } catch {
      // Keep the active preference for the current page when storage is blocked.
    }
  }

  return { theme, toggleTheme };
}
