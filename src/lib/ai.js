import { httpsCallable } from 'firebase/functions';
import { functions } from './firebaseServices';
import { getApiSettings } from './apiSettings';
import { auth } from '../firebase/config';
import { getFirebaseSetupMessage } from './runtimeConfig';

const call = (name) => {
  return (payload = {}) => {
    if (!functions) {
      throw new Error(getFirebaseSetupMessage());
    }

    const callable = httpsCallable(functions, name);
    const { geminiApiKey, githubToken } = getApiSettings();
    const currentUser = auth?.currentUser || null;
    return callable({
      ...payload,
      apiKey: geminiApiKey || payload.apiKey || '',
      githubToken: githubToken || payload.githubToken || '',
      userId: currentUser?.uid || payload.userId || '',
    });
  };
};

export const detectErrors = (payload) => call('detectErrors')(payload);
export const applySuggestedFix = (payload) => call('applySuggestedFix')(payload);
export const explainCode = (payload) => call('explainCode')(payload);
export const generateReadme = (payload) => call('generateReadme')(payload);
export const generateDiagram = (payload) => call('generateDiagram')(payload);
export const assistantChat = (payload) => call('assistantChat')(payload);
export const githubListRepos = (payload) => call('githubListRepos')(payload);
export const githubRepoStatus = (payload) => call('githubRepoStatus')(payload);
export const githubGenerateCommitMessage = (payload) =>
  call('githubGenerateCommitMessage')(payload);
export const githubPushChanges = (payload) => call('githubPushChanges')(payload);
export const githubStartConnect = (payload) => call('githubStartConnect')(payload);
export const syncUserProfile = (payload) => call('syncUserProfile')(payload);
export const getSystemHealth = (payload) => call('getSystemHealth')(payload);
