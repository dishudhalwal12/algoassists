import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { getApiSettings } from '../lib/apiSettings';
import { ensureUserProfile } from '../lib/firestore';
import { getErrorMessage } from '../lib/utils';
import { getFirebaseSetupMessage } from '../lib/runtimeConfig';

const AuthContext = createContext(null);

function createFallbackProfile(nextUser) {
  return {
    uid: nextUser.uid,
    name: nextUser.displayName || nextUser.email?.split('@')[0] || 'Student',
    email: nextUser.email,
    role: 'Student',
    status: 'Active',
    githubConnected: false,
    githubLogin: '',
    githubInstallationId: '',
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileSyncError, setProfileSyncError] = useState('');
  const [systemHealth, setSystemHealth] = useState(null);
  const [systemHealthLoading, setSystemHealthLoading] = useState(false);
  const [systemHealthError, setSystemHealthError] = useState('');

  const refreshSystemHealth = async () => {
    if (!auth || !db) {
      const message = getFirebaseSetupMessage();
      setSystemHealth(null);
      setSystemHealthError(message);
      return null;
    }

    if (!auth.currentUser) {
      setSystemHealth(null);
      setSystemHealthError('');
      return null;
    }

    setSystemHealthLoading(true);

    try {
      const settings = getApiSettings();
      const warnings = [
        'Auth and profile bootstrap are running in Firestore fallback mode for local development. AI and GitHub backend actions still require deployed or emulated Cloud Functions.',
      ];

      if (!settings.geminiApiKey?.trim()) {
        warnings.push('Add a Gemini API key in Settings to enable local AI requests once the backend is reachable.');
      }

      if (!settings.githubToken?.trim()) {
        warnings.push('Add a GitHub personal access token in Settings before using repository actions.');
      }

      const nextHealth = {
        mode: 'local-fallback',
        firestore: { ready: true },
        functions: {
          ready: false,
          region: 'asia-south1',
        },
        gemini: {
          ready: Boolean(settings.geminiApiKey?.trim()),
          byoSupported: true,
        },
        github: {
          ready: Boolean(settings.githubToken?.trim()),
          authMode: 'personal-access-token',
          appFlowEnabled: false,
        },
        warnings,
      };
      setSystemHealth(nextHealth);
      setSystemHealthError('');
      return nextHealth;
    } catch (error) {
      const message = getErrorMessage(error, 'Unable to build local backend health state.');
      setSystemHealth(null);
      setSystemHealthError(message);
      return null;
    } finally {
      setSystemHealthLoading(false);
    }
  };

  useEffect(() => {
    let profileUnsubscribe = null;

    if (!auth || !db) {
      setUser(null);
      setProfile(null);
      setProfileSyncError(getFirebaseSetupMessage());
      setSystemHealth(null);
      setSystemHealthError(getFirebaseSetupMessage());
      setLoading(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = null;
      }

      setUser(nextUser);
      setLoading(true);

      if (!nextUser) {
        setProfile(null);
        setProfileSyncError('');
        setSystemHealth(null);
        setSystemHealthError('');
        setLoading(false);
        return;
      }

      const profileRef = doc(db, 'users', nextUser.uid);
      let fallbackProfile = createFallbackProfile(nextUser);
      setProfileSyncError('');

      try {
        const bootstrapResponse = await ensureUserProfile({
          uid: nextUser.uid,
          name: nextUser.displayName || '',
          email: nextUser.email || '',
        });
        fallbackProfile = bootstrapResponse.profile || fallbackProfile;
      } catch (error) {
        const message = getErrorMessage(error);
        if (error?.code === 'permission-denied' || /insufficient permissions/i.test(message)) {
          setProfileSyncError('');
        } else {
          console.warn(`[Auth] Profile sync failed: ${message}`);
          setProfileSyncError(message);
        }
      }

      profileUnsubscribe = onSnapshot(
        profileRef,
        (snapshot) => {
          setProfile(snapshot.exists() ? snapshot.data() : fallbackProfile);
          setLoading(false);
        },
        (error) => {
          const message = getErrorMessage(error);
          if (!(error?.code === 'permission-denied' || /insufficient permissions/i.test(message))) {
            console.warn(`[Auth] Profile subscription failed: ${message}`);
          }
          setProfile(fallbackProfile);
          setLoading(false);
        },
      );

      await refreshSystemHealth();
    });

    return () => {
      unsubscribe();
      if (profileUnsubscribe) {
        profileUnsubscribe();
      }
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      profileSyncError,
      systemHealth,
      systemHealthLoading,
      systemHealthError,
      refreshSystemHealth,
      logout: () => signOut(auth),
    }),
    [
      loading,
      profile,
      profileSyncError,
      refreshSystemHealth,
      systemHealth,
      systemHealthError,
      systemHealthLoading,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}
