import {
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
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

export function subscribeToCollection(path, conditions, callback, onError = () => {}) {
  const constraints = [...conditions];
  const collectionRef = query(collection(db, path), ...constraints);
  return onSnapshot(
    collectionRef,
    (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })),
      );
    },
    (error) => {
      console.warn(`[Firestore] ${path} subscription failed: ${getErrorMessage(error)}`);
      onError(error);
    },
  );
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

export const queryBuilders = {
  collection,
  query,
  where,
  orderBy,
  limit,
};
