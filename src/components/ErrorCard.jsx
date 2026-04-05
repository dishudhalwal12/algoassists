import { AlertTriangle, Wand2 } from 'lucide-react';

export default function ErrorCard({ error, onApply, disabled = false }) {
  return (
    <div className="panel-card panel-card-hover fade-in-up p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="pill-badge">
          <AlertTriangle size={14} />
          Line {error.line}
        </span>
        <span className="text-sm font-semibold text-ink">{error.type}</span>
        <span className="text-[11px] uppercase tracking-[0.22em] text-muted">
          {error.severity || 'issue'}
        </span>
      </div>
      <p className="mt-4 text-sm leading-6 text-[#555555]">{error.message}</p>
      {error.explanation ? <p className="mt-2 text-sm leading-6 text-muted">{error.explanation}</p> : null}
      <div className="mt-4 rounded-[16px] border border-border bg-shell px-4 py-3 font-mono text-xs leading-6 text-ink">
        {error.fix || error.replacement || 'No direct fix returned.'}
      </div>
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          disabled={disabled}
          onClick={onApply}
          className="btn-primary px-4 py-2"
        >
          <Wand2 size={15} />
          Apply Fix
        </button>
      </div>
    </div>
  );
}
