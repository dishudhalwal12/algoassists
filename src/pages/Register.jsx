import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { BadgeCheck, LayoutPanelLeft, Sparkles } from 'lucide-react';
import Logo from '../components/Logo';
import { auth } from '../firebase/config';
import { ensureUserProfile } from '../lib/firestore';
import { getErrorMessage } from '../lib/utils';

const roles = ['Student', 'Admin'];

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Student',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const email = form.email.trim().toLowerCase();
      const credential = await createUserWithEmailAndPassword(auth, email, form.password);

      await updateProfile(credential.user, {
        displayName: form.name.trim(),
      });

      let role = 'Student';

      try {
        const profileResponse = await ensureUserProfile({
          uid: credential.user.uid,
          name: form.name.trim(),
          email,
          requestedRole: form.role,
        });
        role = profileResponse.profile?.role || 'Student';
      } catch (profileError) {
        console.warn(`[Register] Profile sync failed: ${getErrorMessage(profileError)}`);
      }

      navigate(role === 'Admin' ? '/admin' : '/dashboard', { replace: true });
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
              Workspace setup
            </span>
            <h1 className="mt-5 text-[44px] font-bold tracking-[-0.07em] text-ink">
              Create an Algoassists workspace that is ready for real usage from day one.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#555555]">
              Choose the role that matches your workflow, sign in once, and the app opens with realistic starter context, complete screens, and intact backend integrations.
            </p>
          </div>

          <div className="grid gap-4">
            <div className="rounded-[18px] border border-border bg-white px-4 py-4">
              <div className="flex items-center gap-3">
                <LayoutPanelLeft size={18} className="text-accent" />
                <p className="text-sm font-semibold text-ink">Dashboard, docs, GitHub, and admin surfaces feel complete immediately.</p>
              </div>
            </div>
            <div className="rounded-[18px] border border-border bg-white px-4 py-4">
              <div className="flex items-center gap-3">
                <BadgeCheck size={18} className="text-accent" />
                <p className="text-sm font-semibold text-ink">Real Firebase auth and profile creation stay fully intact.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="panel-card my-auto w-full p-8 sm:p-10">
          <Logo />
          <h1 className="mt-8 text-[32px] font-bold tracking-[-0.06em] text-ink">Create Account</h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Set up your Algoassists workspace with the role that fits your review and delivery workflow.
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <label className="block">
              <span className="field-label">Name</span>
              <input
                type="text"
                required
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                className="input-surface"
                placeholder="Your full name"
              />
            </label>

            <label className="block">
              <span className="field-label">Email</span>
              <input
                type="email"
                required
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                className="input-surface"
                placeholder="you@example.com"
              />
            </label>

            <label className="block">
              <span className="field-label">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                className="input-surface"
                placeholder="At least 6 characters"
              />
            </label>

            <div>
              <span className="field-label">Role</span>
              <div className="grid grid-cols-2 gap-3">
                {roles.map((role) => {
                  const selected = form.role === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, role }))}
                      className={
                        selected
                          ? 'pill-badge justify-center rounded-[14px] py-3 text-sm'
                          : 'motion-safe-transition rounded-[14px] border border-border bg-white px-4 py-3 text-sm font-semibold text-muted hover:border-accent hover:text-accent'
                      }
                    >
                      {role}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-5 text-muted">
                Admin access is only granted when this email is present in the Firestore admin allowlist.
              </p>
            </div>

            {error ? (
              <div className="rounded-[16px] bg-accent-soft px-4 py-3 text-sm text-accent">{error}</div>
            ) : null}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-accent">
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
