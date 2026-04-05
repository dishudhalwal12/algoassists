import { Sparkles } from 'lucide-react';

export default function EmptyState({ title, description, action, compact = false }) {
  return (
    <div className={`glass-panel flex flex-col items-center justify-center px-6 text-center ${compact ? 'min-h-[170px] py-8' : 'min-h-[220px] py-10'}`}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Sparkles size={18} />
      </div>
      <h3 className="mt-4 text-lg font-semibold tracking-[-0.04em] text-ink">{title}</h3>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
