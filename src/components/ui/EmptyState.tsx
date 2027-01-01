import React from 'react';
import { Database, Plus } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  primaryLabel: string;
  onPrimary: () => void;
  onLoadSample?: () => void;
  loadingSample?: boolean;
}

export function EmptyState({
  title,
  description,
  primaryLabel,
  onPrimary,
  onLoadSample,
  loadingSample,
}: EmptyStateProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
      <h3 className="font-display text-base font-semibold text-slate-900 mb-1.5">{title}</h3>
      <p className="text-sm text-slate-500 max-w-md mx-auto mb-6 leading-relaxed">{description}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={onPrimary}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          {primaryLabel}
        </button>
        {onLoadSample && (
          <button
            onClick={onLoadSample}
            disabled={loadingSample}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            {loadingSample ? 'Loading sample data...' : 'Load Enterprise Sample Data'}
          </button>
        )}
      </div>
    </div>
  );
}
