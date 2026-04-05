import { useEffect, useState } from 'react';
import ApiSettingsButton from './ApiSettingsButton';
import StatusBanner from './StatusBanner';
import { useAuth } from '../hooks/useAuth';
import {
  API_SETTINGS_CHANGED_EVENT,
  getApiSettings,
} from '../lib/apiSettings';

export default function SystemHealthBanner() {
  const {
    user,
    profileSyncError,
    refreshSystemHealth,
    systemHealth,
    systemHealthError,
    systemHealthLoading,
  } = useAuth();
  const [settings, setSettings] = useState(() => getApiSettings());

  useEffect(() => {
    const syncSettings = () => setSettings(getApiSettings());

    window.addEventListener(API_SETTINGS_CHANGED_EVENT, syncSettings);
    window.addEventListener('storage', syncSettings);

    return () => {
      window.removeEventListener(API_SETTINGS_CHANGED_EVENT, syncSettings);
      window.removeEventListener('storage', syncSettings);
    };
  }, []);

  if (!user) {
    return null;
  }

  const actions = (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => refreshSystemHealth()} className="btn-secondary px-4 py-2.5">
        Refresh Health
      </button>
      <ApiSettingsButton />
    </div>
  );

  if (systemHealthLoading && !systemHealth) {
    return (
      <StatusBanner
        tone="info"
        title="Checking backend readiness"
        description="Algoassists is verifying Firebase Functions, Gemini, and GitHub delivery settings."
        action={actions}
      />
    );
  }

  if (profileSyncError || systemHealthError) {
    return (
      <StatusBanner
        tone="error"
        title="Backend setup is incomplete"
        description={
          profileSyncError
          || systemHealthError
          || systemHealth?.warnings?.[0]
          || 'Cloud Functions are unavailable. Upgrade the Firebase project to Blaze, deploy the backend, then refresh health before demoing the app.'
        }
        action={actions}
      />
    );
  }

  if (systemHealth?.mode === 'local-fallback') {
    return (
      <StatusBanner
        tone="warning"
        title="Local fallback mode is active"
        description={
          systemHealth?.warnings?.[0]
          || 'Cloud Functions are not being auto-checked from this local session. Core auth uses Firestore directly, while AI and GitHub actions still need deployed or emulated backend functions.'
        }
        action={actions}
      />
    );
  }

  if (!systemHealth?.functions?.ready) {
    return (
      <StatusBanner
        tone="error"
        title="Backend setup is incomplete"
        description={
          systemHealth?.warnings?.[0]
          || 'Cloud Functions are unavailable. Upgrade the Firebase project to Blaze, deploy the backend, then refresh health before demoing the app.'
        }
        action={actions}
      />
    );
  }

  if (!systemHealth?.gemini?.ready && !settings.geminiApiKey) {
    return (
      <StatusBanner
        tone="warning"
        title="Gemini is not configured yet"
        description="Add a Gemini API key in Settings or configure the project secret so detection, docs, diagrams, and the assistant can run live."
        action={actions}
      />
    );
  }

  if (!settings.githubToken) {
    return (
      <StatusBanner
        tone="warning"
        title="GitHub token is missing"
        description="Add a fine-grained GitHub personal access token in Settings to load repositories, compare diffs, draft commit messages, and push changes."
        action={actions}
      />
    );
  }

  return null;
}
