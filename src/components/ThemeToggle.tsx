import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const THEME_KEY = 'ledgerlens_theme';

export function useTheme() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      window.localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [dark]);

  return { dark, toggle: () => setDark((prev) => !prev) };
}

interface ThemeToggleProps {
  dark: boolean;
  onToggle: () => void;
  label?: string;
}

export function ThemeToggle({ dark, onToggle, label = 'Toggle color theme' }: ThemeToggleProps) {
  return (
    <button
      onClick={onToggle}
      aria-label={label}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
    >
      {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}
