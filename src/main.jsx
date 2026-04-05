import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { AuthProvider } from './hooks/useAuth';
import { WorkspaceProvider } from './hooks/useWorkspace';
import SetupChecklist from './components/SetupChecklist';
import { hasFirebaseConfig } from './lib/runtimeConfig';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      {hasFirebaseConfig ? (
        <AuthProvider>
          <WorkspaceProvider>
            <App />
          </WorkspaceProvider>
        </AuthProvider>
      ) : (
        <SetupChecklist />
      )}
    </BrowserRouter>
  </React.StrictMode>,
);
