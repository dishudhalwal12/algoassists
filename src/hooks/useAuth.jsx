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
import { getSystemHealth, syncUserProfile } from '../lib/ai';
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
      const response = await getSystemHealth({});
      const nextHealth = response.data || null;
      setSystemHealth(nextHealth);
      setSystemHealthError('');
      return nextHealth;
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Cloud Functions could not be reached. Upgrade the Firebase project to Blaze and deploy the backend before demoing AI or GitHub flows.',
      );
      setSystemHealth({
        firestore: { ready: false },
        functions: { ready: false, region: 'asia-south1' },
        gemini: { ready: false, byoSupported: true },
        github: { ready: false, authMode: 'personal-access-token', appFlowEnabled: false },
        warnings: [message],
      });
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
        const bootstrapResponse = await syncUserProfile({
          name: nextUser.displayName || '',
          email: nextUser.email || '',
        });
        fallbackProfile = bootstrapResponse.data?.profile || fallbackProfile;
      } catch (error) {
        const message = getErrorMessage(error);
        console.warn(`[Auth] Profile sync failed: ${message}`);
        setProfileSyncError(message);
      }

      profileUnsubscribe = onSnapshot(
        profileRef,
        (snapshot) => {
          setProfile(snapshot.exists() ? snapshot.data() : fallbackProfile);
          setLoading(false);
        },
        (error) => {
          console.warn(`[Auth] Profile subscription failed: ${getErrorMessage(error)}`);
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
