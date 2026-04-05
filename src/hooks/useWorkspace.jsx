import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { importWorkspaceFiles } from '../lib/workspaceImport';
import {
  deriveWorkspace,
  normalizeWorkspaceState,
  patchWorkspaceState,
} from '../lib/workspaceModel';

const STORAGE_KEY = 'algoassists_workspace_v1';
const STORAGE_KEY_SUFFIX = '_workspace_v1';
const defaultWorkspace = normalizeWorkspaceState();

function getLegacyWorkspaceValue() {
  if (typeof window === 'undefined') {
    return null;
  }

  const legacyKey = Object.keys(window.localStorage).find(
    (key) => key !== STORAGE_KEY && key.endsWith(STORAGE_KEY_SUFFIX),
  );

  return legacyKey ? window.localStorage.getItem(legacyKey) : null;
}

function clearLegacyWorkspaceValues() {
  if (typeof window === 'undefined') {
    return;
  }

  Object.keys(window.localStorage)
    .filter((key) => key !== STORAGE_KEY && key.endsWith(STORAGE_KEY_SUFFIX))
    .forEach((key) => window.localStorage.removeItem(key));
}

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const [workspaceState, setWorkspaceState] = useState(() => {
    if (typeof window === 'undefined') {
      return defaultWorkspace;
    }

    const stored = window.localStorage.getItem(STORAGE_KEY) || getLegacyWorkspaceValue();
    return stored ? normalizeWorkspaceState(JSON.parse(stored)) : defaultWorkspace;
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspaceState));
    clearLegacyWorkspaceValues();
  }, [workspaceState]);

  const workspace = useMemo(() => deriveWorkspace(workspaceState), [workspaceState]);

  const value = useMemo(
    () => ({
      workspace,
      setActiveFilePath: (activeFilePath) =>
        setWorkspaceState((current) => patchWorkspaceState(current, { activeFilePath })),
      updateWorkspace: (patch) =>
        setWorkspaceState((current) => patchWorkspaceState(current, patch)),
      resetWorkspace: () =>
        setWorkspaceState(defaultWorkspace),
      importWorkspace: async (files) => {
        const importedWorkspace = await importWorkspaceFiles(files);
        const normalizedWorkspace = normalizeWorkspaceState(importedWorkspace);
        setWorkspaceState(normalizedWorkspace);
        return deriveWorkspace(normalizedWorkspace);
      },
    }),
    [workspace],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }

  return context;
}
