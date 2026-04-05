import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import {
  clearApiSettings,
  getApiSettings,
  saveApiSettings,
} from '../lib/apiSettings';

export default function ApiSettingsButton() {
  const [open, setOpen] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [githubToken, setGitHubToken] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    const settings = getApiSettings();
    setGeminiApiKey(settings.geminiApiKey || '');
    setGitHubToken(settings.githubToken || '');
    setSaved(false);
  }, [open]);

  return (
    <>
      <button type="button" className="btn-secondary py-2.5" onClick={() => setOpen(true)}>
        <KeyRound size={16} />
        Settings
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/35 px-4">
          <div className="panel-card w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold tracking-[-0.04em] text-ink">AI + GitHub Settings</h3>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Save a Gemini key and GitHub personal access token locally in this browser so delivery-day features keep working even when project secrets are incomplete.
                </p>
              </div>
              <button type="button" className="text-sm font-semibold text-muted" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>

            <label className="mt-6 block">
              <span className="field-label">Gemini API Key</span>
              <textarea
                value={geminiApiKey}
                onChange={(event) => setGeminiApiKey(event.target.value)}
                rows={5}
                className="input-surface"
                placeholder="Paste your Gemini API key here"
              />
            </label>

            <label className="mt-5 block">
              <span className="field-label">GitHub Personal Access Token</span>
              <textarea
                value={githubToken}
                onChange={(event) => setGitHubToken(event.target.value)}
                rows={4}
                className="input-surface"
                placeholder="Paste a fine-grained GitHub token with repository read/write access"
              />
              <p className="mt-2 text-xs leading-5 text-muted">
                This token stays in local browser storage and powers repository status, commit drafting, and push actions.
              </p>
            </label>

            {saved ? (
              <div className="mt-4 rounded-[10px] bg-success/10 px-4 py-3 text-sm text-success">
                Settings saved locally in this browser.
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  saveApiSettings({
                    geminiApiKey: geminiApiKey.trim(),
                    githubToken: githubToken.trim(),
                  });
                  setSaved(true);
                }}
              >
                Save Settings
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  clearApiSettings();
                  setGeminiApiKey('');
                  setGitHubToken('');
                  setSaved(false);
                }}
              >
                Clear Saved Keys
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
