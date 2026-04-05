import { AlertTriangle, CheckCircle2, FileCode2 } from 'lucide-react';
import Logo from './Logo';
import {
  APP_NAME,
  REQUIRED_FIREBASE_ENV_KEYS,
  incompleteFirebaseEnvKeys,
} from '../lib/runtimeConfig';

export default function SetupChecklist() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-shell px-6 py-12">
      <div className="panel-card w-full max-w-3xl p-8 sm:p-10">
        <Logo />

        <div className="mt-8 flex items-start gap-4 rounded-[24px] border border-accent/15 bg-accent-soft/60 p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-accent shadow-card">
            <AlertTriangle size={22} />
          </div>
          <div>
            <h1 className="text-[32px] font-bold tracking-[-0.06em] text-ink">
              {APP_NAME} needs local Firebase setup
            </h1>
            <p className="mt-3 text-sm leading-7 text-[#555555]">
              The app is opening without the Firebase web app values that are normally stored in
              <code className="mx-1 rounded bg-white px-2 py-1 text-xs text-ink">.env</code>.
              Add those values, restart
              <code className="mx-1 rounded bg-white px-2 py-1 text-xs text-ink">npm run dev</code>,
              and the app will boot normally.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-[24px] border border-border bg-white p-6">
            <div className="flex items-center gap-3">
              <FileCode2 size={18} className="text-accent" />
              <h2 className="text-lg font-semibold text-ink">Quick setup</h2>
            </div>
            <div className="mt-5 space-y-4 text-sm leading-6 text-[#555555]">
              <p>1. Copy the keys from <code className="rounded bg-shell px-2 py-1 text-xs text-ink">.env.example</code> into a new <code className="rounded bg-shell px-2 py-1 text-xs text-ink">.env</code> file.</p>
              <p>2. Paste the real Firebase web app values for this project.</p>
              <p>3. Keep <code className="rounded bg-shell px-2 py-1 text-xs text-ink">VITE_USE_FUNCTIONS_EMULATOR=false</code> unless you are intentionally running the local Functions emulator.</p>
              <p>4. Restart the dev server after saving the file.</p>
            </div>
          </section>

          <section className="rounded-[24px] border border-border bg-white p-6">
            <h2 className="text-lg font-semibold text-ink">Required keys</h2>
            <div className="mt-5 flex flex-wrap gap-2">
              {REQUIRED_FIREBASE_ENV_KEYS.map((key) => {
                const needsAttention = incompleteFirebaseEnvKeys.includes(key);
                return (
                  <span
                    key={key}
                    className={
                      needsAttention
                        ? 'rounded-full bg-accent-soft px-3 py-2 text-xs font-semibold text-accent'
                        : 'rounded-full bg-success/10 px-3 py-2 text-xs font-semibold text-success'
                    }
                  >
                    {key}
                  </span>
                );
              })}
            </div>

            <div className="mt-6 rounded-[18px] bg-shell px-4 py-4 text-sm text-muted">
              <div className="flex items-center gap-2 font-semibold text-ink">
                <CheckCircle2 size={16} className="text-success" />
                Recommended check
              </div>
              <p className="mt-2 leading-6">
                Run <code className="rounded bg-white px-2 py-1 text-xs text-ink">npm run doctor</code> after creating the
                <code className="mx-1 rounded bg-white px-2 py-1 text-xs text-ink">.env</code>
                file to confirm the setup is ready.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
