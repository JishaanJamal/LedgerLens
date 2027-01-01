import React from 'react';
import { Globe } from 'lucide-react';
import { SUPPORTED_LANGUAGES, useLanguage, type LanguageCode } from '../lib/i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { language, setLanguage } = useLanguage();

  return (
    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0">
      <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      <select
        aria-label="Select language"
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {compact ? lang.code.toUpperCase() : lang.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
