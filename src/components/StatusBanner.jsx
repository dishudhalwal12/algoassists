import { AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react';

const toneMap = {
  info: {
    icon: Info,
    className: 'border-[#d9e2ff] bg-[#f6f8ff] text-[#3853a4]',
  },
  success: {
    icon: CheckCircle2,
    className: 'border-[#ccebd7] bg-[#f2fbf5] text-[#1d8a4c]',
  },
  warning: {
    icon: Sparkles,
    className: 'border-[#ffd9c4] bg-[#fff6f0] text-[#c96b26]',
  },
  error: {
    icon: AlertCircle,
    className: 'border-[#f4c8c6] bg-[#fff1f0] text-accent',
  },
};

export default function StatusBanner({ title, description, tone = 'info', action = null }) {
  const config = toneMap[tone] || toneMap.info;
  const Icon = config.icon;

  return (
    <div className={`rounded-[18px] border px-4 py-4 ${config.className}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-full bg-white/70 p-2">
            <Icon size={16} />
          </div>
          <div>
            <p className="text-sm font-semibold">{title}</p>
            {description ? <p className="mt-1 text-sm leading-6 opacity-90">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
