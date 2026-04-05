import {
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { getErrorMessage } from './utils';

export async function ensureUsageEvent(userId, eventType, count = 1, meta = {}) {
  await addDoc(collection(db, 'usageEvents'), {
    userId,
    eventType,
    count,
    meta,
    createdAt: serverTimestamp(),
  });
}

export async function saveSession({
  id,
  userId,
  type,
  title,
  language,
  input,
  output,
  status = 'completed',
}) {
  const payload = {
    userId,
    type,
    title,
    language,
    input,
    output,
    status,
    updatedAt: serverTimestamp(),
  };

  if (id) {
    await updateDoc(doc(db, 'sessions', id), payload);
    return id;
  }

  const newDoc = await addDoc(collection(db, 'sessions'), {
    ...payload,
    createdAt: serverTimestamp(),
  });
  return newDoc.id;
}

export async function saveErrorRun({
  userId,
  language,
  sourceCode,
  errors,
  fixedCount = 0,
  ml = null,
}) {
  return addDoc(collection(db, 'errorRuns'), {
    userId,
    language,
    sourceCode,
    errors,
    fixedCount,
    ml,
    createdAt: serverTimestamp(),
  });
}

export async function saveDocumentOutput({
  userId,
  projectName,
  techStack,
  description,
  markdown,
}) {
  return addDoc(collection(db, 'documents'), {
    userId,
    projectName,
    techStack,
    description,
    markdown,
    createdAt: serverTimestamp(),
  });
}

export async function saveDiagramOutput({ userId, sourceCode, diagramType, mermaid }) {
  return addDoc(collection(db, 'diagrams'), {
    userId,
    sourceCode,
    diagramType,
    mermaid,
    createdAt: serverTimestamp(),
  });
}

export async function saveGitHubAction({
  userId,
  repo,
  branch,
  actionType,
  message,
  commitSha = '',
  filesChanged = [],
  status = 'success',
}) {
  return addDoc(collection(db, 'githubActions'), {
    userId,
    repo,
    branch,
    actionType,
    message,
    commitSha,
    filesChanged,
    status,
    createdAt: serverTimestamp(),
  });
}

export async function getUserStats(userId, isAdmin = false) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const baseQuery = (name) =>
    isAdmin
      ? collection(db, name)
      : query(collection(db, name), where('userId', '==', userId));

  const [sessionsSnap, docsSnap, githubSnap, errorSnap, usersCount] = await Promise.all([
    getDocs(baseQuery('sessions')),
    getDocs(baseQuery('documents')),
    getDocs(baseQuery('githubActions')),
    getDocs(baseQuery('errorRuns')),
    isAdmin ? getCountFromServer(collection(db, 'users')) : Promise.resolve(null),
  ]);

  const sessionsToday = sessionsSnap.docs.filter((entry) => {
    const createdAt = entry.data().createdAt?.toDate?.();
    return createdAt && createdAt >= today;
  }).length;

  const errorsFixed = errorSnap.docs.reduce(
    (total, entry) => total + Number(entry.data().fixedCount || 0),
    0,
  );

  const docsGenerated = docsSnap.size;
  const pushes = githubSnap.docs.filter((entry) => entry.data().actionType === 'push').length;

  return {
    sessionsToday,
    errorsFixed,
    docsGenerated,
    githubPushes: pushes,
    totalUsers: usersCount?.data().count || 0,
    apiCalls: sessionsSnap.size + docsSnap.size + githubSnap.size + errorSnap.size,
  };
}

export async function getAdminUsers() {
  const [usersSnapshot, sessionsSnapshot] = await Promise.all([
    getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'))),
    getDocs(collection(db, 'sessions')),
  ]);

  const sessionCounts = sessionsSnapshot.docs.reduce((accumulator, entry) => {
    const userId = entry.data().userId;
    accumulator[userId] = (accumulator[userId] || 0) + 1;
    return accumulator;
  }, {});

  return usersSnapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
    sessionsCount: sessionCounts[item.id] || 0,
  }));
}

export async function getAdminAllowlist(email) {
  if (!email) {
    return false;
  }

  const snapshot = await getDoc(doc(db, 'adminAllowlist', email.toLowerCase()));
  return snapshot.exists();
}

export async function updateUserPresence(uid) {
  await setDoc(
    doc(db, 'users', uid),
    {
      lastSeenAt: serverTimestamp(),
      status: 'Active',
    },
    { merge: true },
  );
}

function normalizeProfileName(name, email) {
  return name?.trim() || email?.split('@')[0] || 'Student';
}

function createProfileWritePayload({
  uid,
  email,
  name,
  requestedRole = 'Student',
  existingProfile = {},
  includeCreatedAt = false,
}) {
  const normalizedEmail = String(email || existingProfile.email || '')
    .trim()
    .toLowerCase();
  const normalizedName = normalizeProfileName(name, normalizedEmail);
  const preferredRole = requestedRole === 'Admin' ? 'Admin' : 'Student';
  const persistedRole = existingProfile.role || null;

  return {
    uid,
    name: normalizedName,
    email: normalizedEmail,
    status: existingProfile.status || 'Active',
    githubConnected: Boolean(existingProfile.githubConnected),
    githubLogin: existingProfile.githubLogin || '',
    githubInstallationId: existingProfile.githubInstallationId || '',
    ...(persistedRole ? { role: persistedRole } : {}),
    ...(!persistedRole ? { role: preferredRole } : {}),
    updatedAt: serverTimestamp(),
    lastSeenAt: serverTimestamp(),
    ...(includeCreatedAt ? { createdAt: serverTimestamp() } : {}),
  };
}

function toProfileModel({
  uid,
  email,
  name,
  requestedRole = 'Student',
  existingProfile = {},
}) {
  const normalizedEmail = String(email || existingProfile.email || '')
    .trim()
    .toLowerCase();

  return {
    uid,
    name: normalizeProfileName(name, normalizedEmail),
    email: normalizedEmail,
    role: existingProfile.role || (requestedRole === 'Admin' ? 'Admin' : 'Student'),
    status: existingProfile.status || 'Active',
    githubConnected: Boolean(existingProfile.githubConnected),
    githubLogin: existingProfile.githubLogin || '',
    githubInstallationId: existingProfile.githubInstallationId || '',
  };
}

function toCollectionItems(snapshot) {
  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
}

export async function ensureUserProfile({
  uid,
  email,
  name = '',
  requestedRole = 'Student',
}) {
  const profileRef = doc(db, 'users', uid);
  const profileSnapshot = await getDoc(profileRef);
  const existingProfile = profileSnapshot.exists() ? profileSnapshot.data() : {};
  const profileModel = toProfileModel({
    uid,
    email,
    name,
    requestedRole,
    existingProfile,
  });

  const primaryPayload = createProfileWritePayload({
    uid,
    email,
    name,
    requestedRole,
    existingProfile,
    includeCreatedAt: !profileSnapshot.exists(),
  });

  try {
    await setDoc(profileRef, primaryPayload, { merge: true });
    return {
      profile: profileModel,
      requestedAdminDenied: false,
    };
  } catch (error) {
    if (!profileSnapshot.exists() && requestedRole === 'Admin') {
      const fallbackProfile = toProfileModel({
        uid,
        email,
        name,
        requestedRole: 'Student',
        existingProfile,
      });
      const fallbackPayload = createProfileWritePayload({
        uid,
        email,
        name,
        requestedRole: 'Student',
        existingProfile,
        includeCreatedAt: true,
      });

      await setDoc(profileRef, fallbackPayload, { merge: true });
      return {
        profile: fallbackProfile,
        requestedAdminDenied: true,
      };
    }

    throw error;
  }
}

export function subscribeToCollection(path, conditions, callback, onError = () => {}) {
  const constraints = [...conditions];
  const collectionRef = query(collection(db, path), ...constraints);
  const pollIntervalMs = 15000;
  const retryDelaysMs = [1200, 2500];
  let disposed = false;
  let retryIndex = 0;
  let pollTimer = null;
  let retryTimer = null;

  const schedulePoll = () => {
    if (disposed) {
      return;
    }

    pollTimer = globalThis.setTimeout(loadSnapshot, pollIntervalMs);
  };

  const loadSnapshot = async () => {
    if (disposed) {
      return;
    }

    try {
      const snapshot = await getDocs(collectionRef);
      if (disposed) {
        return;
      }

      retryIndex = 0;
      callback(toCollectionItems(snapshot));
      schedulePoll();
    } catch (error) {
      if (disposed) {
        return;
      }

      const isPermissionIssue = error?.code === 'permission-denied';
      if (isPermissionIssue && retryIndex < retryDelaysMs.length) {
        const delayMs = retryDelaysMs[retryIndex];
        retryIndex += 1;
        retryTimer = globalThis.setTimeout(loadSnapshot, delayMs);
        return;
      }

      console.warn(`[Firestore] ${path} subscription failed: ${getErrorMessage(error)}`);
      onError(error);
    }
  };

  loadSnapshot();

  return () => {
    disposed = true;
    if (pollTimer) {
      globalThis.clearTimeout(pollTimer);
    }
    if (retryTimer) {
      globalThis.clearTimeout(retryTimer);
    }
  };
}

export const queryBuilders = {
  collection,
  query,
  where,
  orderBy,
  limit,
};
