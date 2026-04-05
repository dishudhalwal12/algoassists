import { Link } from 'react-router-dom';

export default function Logo({ compact = false }) {
  return (
    <Link
      to="/"
      className={`inline-flex items-center ${compact ? 'gap-1 text-lg' : 'gap-1.5 text-[28px]'}`}
    >
      <span className="font-extrabold tracking-[-0.06em] text-ink">Algo</span>
      <span className="font-extrabold tracking-[-0.06em] text-accent">assists</span>
    </Link>
  );
}
