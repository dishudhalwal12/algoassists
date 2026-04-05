import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import Logo from '../components/Logo';
import { auth } from '../firebase/config';
import { ensureUserProfile } from '../lib/firestore';
import { getErrorMessage } from '../lib/utils';

const benefits = [
  'Premium dashboard and analytics surfaces',
  'Live GitHub, docs, explainer, and error workflows',
  'Consistent workspace activity across every screen',
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const credential = await signInWithEmailAndPassword(auth, form.email.trim(), form.password);
      let role = 'Student';

      try {
        const profileResponse = await ensureUserProfile({
          uid: credential.user.uid,
          name: credential.user.displayName || '',
          email: credential.user.email || form.email.trim(),
        });
        role = profileResponse.profile?.role || 'Student';
      } catch (profileError) {
        console.warn(`[Login] Profile sync failed: ${getErrorMessage(profileError)}`);
      }

      const destination =
        location.state?.from?.pathname || (role === 'Admin' ? '/admin' : '/dashboard');

      navigate(destination, { replace: true });
    } catch (submissionError) {
      setError(getErrorMessage(submissionError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-gradient min-h-screen px-6 py-12">
      <div className="mx-auto grid min-h-[calc(100vh-6rem)] max-w-6xl gap-6 lg:grid-cols-[0.95fr_0.8fr]">
        <div className="hero-card hidden p-10 lg:flex lg:flex-col lg:justify-between">
          <div>
            <Logo />
            <span className="soft-stat-chip mt-8">
              <Sparkles size={14} />
              Premium workspace
            </span>
            <h1 className="mt-5 text-[44px] font-bold tracking-[-0.07em] text-ink">
              Step into a workspace that already looks polished before the first API call lands.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#555555]">
              Algoassists keeps the real backend behavior intact while maintaining rich, believable workspace context across dashboards, documentation, code analysis, and delivery flows.
            </p>
          </div>

          <div className="space-y-4">
            {benefits.map((benefit) => (
              <div key={benefit} className="flex items-center gap-3 rounded-[18px] border border-border bg-white px-4 py-4">
                <CheckCircle2 size={18} className="text-accent" />
                <p className="text-sm font-medium text-ink">{benefit}</p>
              </div>
            ))}
            <div className="glass-panel flex items-center gap-3 px-4 py-4">
              <ShieldCheck size={18} className="text-accent" />
              <p className="text-sm text-muted">Secure login still uses your real Firebase auth flow.</p>
            </div>
          </div>
        </div>

        <div className="panel-card my-auto w-full p-8 sm:p-10">
          <Logo />
          <h1 className="mt-8 text-[32px] font-bold tracking-[-0.06em] text-ink">Login</h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Sign in to access your editor sessions, GitHub tools, and premium AI workflows.
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <label className="block">
              <span className="field-label">Email</span>
              <input
                type="email"
                required
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                className="input-surface"
                placeholder="founder@company.com"
              />
            </label>

            <label className="block">
              <span className="field-label">Password</span>
              <input
                type="password"
                required
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                className="input-surface"
                placeholder="Enter your password"
              />
            </label>

            {error ? (
              <div className="rounded-[16px] bg-accent-soft px-4 py-3 text-sm text-accent">{error}</div>
            ) : null}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Need an account?{' '}
            <Link to="/register" className="font-semibold text-accent">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
