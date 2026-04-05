import { formatCompactNumber } from '../lib/utils';

export default function StatsCard({ label, value, note, trend }) {
  return (
    <div className="metric-card fade-in-up">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-4 text-[34px] font-bold tracking-[-0.06em] text-ink">{formatCompactNumber(value)}</p>
      <p className="mt-2 text-sm leading-6 text-[#555555]">{note}</p>
      {trend ? <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-accent">{trend}</p> : null}
    </div>
  );
}
