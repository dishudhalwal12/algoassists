import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import SystemHealthBanner from '../components/SystemHealthBanner';
import { useAuth } from '../hooks/useAuth';
import { updateUserPresence } from '../lib/firestore';

export default function AppShell({ title, children }) {
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (user?.uid) {
      updateUserPresence(user.uid).catch(() => {});
    }
  }, [location.pathname, user?.uid]);

  return (
    <div className="page-shell">
      <Sidebar />
      <div className="min-h-screen lg:ml-[220px]">
        <Header title={title} />
        <main className="page-wrap space-y-5 px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
          <SystemHealthBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
