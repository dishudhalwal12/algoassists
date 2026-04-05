import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FolderUp,
  MessageSquareText,
  SearchCheck,
  Upload,
  Wand2,
} from 'lucide-react';
import CodeEditorPanel from '../components/CodeEditorPanel';
import EmptyState from '../components/EmptyState';
import ErrorCard from '../components/ErrorCard';
import SkeletonBlock from '../components/SkeletonBlock';
import StatsCard from '../components/StatsCard';
import StatusBanner from '../components/StatusBanner';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '../hooks/useAuth';
import { assistantChat } from '../lib/ai';
import {
  ensureUsageEvent,
  queryBuilders,
  saveSession,
  subscribeToCollection,
} from '../lib/firestore';
import {
  countCodeLines,
  formatDateTime,
  getErrorMessage,
  runBestEffort,
} from '../lib/utils';

const workflowChecklist = [
  {
    title: 'Import your project',
    detail: 'Upload one file or a full folder so the workspace can power every tool from the same source context.',
    status: 'ready',
  },
  {
    title: 'Run error detection',
    detail: 'Use the detector to create a saved scan with findings, ML risk context, and fix suggestions.',
    status: 'next',
  },
  {
    title: 'Generate explanation and docs',
    detail: 'Turn the same workspace into code walkthroughs, README output, and diagrams without re-entering context.',
    status: 'next',
  },
  {
    title: 'Publish through GitHub',
    detail: 'Connect a repository, inspect the live diff, draft a commit message, and push the selected file.',
    status: 'next',
  },
];

const defaultStats = {
  sessionsToday: 0,
  errorsFixed: 0,
  docsGenerated: 0,
  githubPushes: 0,
};

const defaultStatsReadiness = {
  sessions: false,
  errors: false,
  documents: false,
  github: false,
};

function DashboardSkeleton() {
  return (
    <>
      <section className="grid gap-5 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="metric-card">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="mt-4 h-10 w-20 rounded-[14px]" />
            <SkeletonBlock className="mt-3 h-3 w-full" />
            <SkeletonBlock className="mt-2 h-3 w-3/4" />
          </div>
        ))}
      </section>
      <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="panel-card p-6">
          <SkeletonBlock className="h-4 w-28" />
          <SkeletonBlock className="mt-4 h-12 w-4/5 rounded-[16px]" />
          <SkeletonBlock className="mt-5 h-[420px] w-full rounded-[24px]" />
        </div>
        <div className="panel-card p-6">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="mt-4 h-3 w-full" />
          <SkeletonBlock className="mt-3 h-3 w-4/5" />
          <SkeletonBlock className="mt-6 h-24 w-full rounded-[18px]" />
          <SkeletonBlock className="mt-4 h-24 w-full rounded-[18px]" />
        </div>
      </section>
    </>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const { workspace, updateWorkspace, importWorkspace } = useWorkspace();
  const { user } = useAuth();
  const [stats, setStats] = useState(defaultStats);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsReadiness, setStatsReadiness] = useState(defaultStatsReadiness);
  const [chatPrompt, setChatPrompt] = useState('');
  const [messages, setMessages] = useState([]);
  const [chatSessionId, setChatSessionId] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  const [latestErrors, setLatestErrors] = useState([]);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (!user?.uid) {
      setStats(defaultStats);
      setStatsReadiness(defaultStatsReadiness);
      setMessages([]);
      setChatSessionId('');
      setLatestErrors([]);
      setStatsLoading(false);
      return undefined;
    }

    setStats(defaultStats);
    setStatsReadiness(defaultStatsReadiness);
    setStatsLoading(true);

    const markReady = (key) => {
      setStatsReadiness((current) => ({ ...current, [key]: true }));
    };

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const unsubscribeSessions = subscribeToCollection(
      'sessions',
      [queryBuilders.where('userId', '==', user.uid)],
      (items) => {
        const assistantSessions = items
          .filter((item) => item.type === 'assistant')
          .sort((left, right) => {
            const leftTime = left.updatedAt?.seconds || left.createdAt?.seconds || 0;
            const rightTime = right.updatedAt?.seconds || right.createdAt?.seconds || 0;
            return rightTime - leftTime;
          });

        if (assistantSessions[0]) {
          setChatSessionId(assistantSessions[0].id);
          setMessages(assistantSessions[0].output?.messages || []);
        } else {
          setChatSessionId('');
          setMessages([]);
        }

        setStats((current) => ({
          ...current,
          sessionsToday: items.filter((entry) => {
            const createdAt = entry.createdAt?.toDate?.();
            return createdAt && createdAt >= startOfToday;
          }).length,
        }));
        markReady('sessions');
      },
      () => markReady('sessions'),
    );

    const unsubscribeErrors = subscribeToCollection(
      'errorRuns',
      [queryBuilders.where('userId', '==', user.uid)],
      (items) => {
        const latest = items
          .sort((left, right) => (right.createdAt?.seconds || 0) - (left.createdAt?.seconds || 0))[0];
        setLatestErrors(latest?.errors || []);
        setStats((current) => ({
          ...current,
          errorsFixed: items.reduce(
            (total, entry) => total + Number(entry.fixedCount || 0),
            0,
          ),
        }));
        markReady('errors');
      },
      () => markReady('errors'),
    );

    const unsubscribeDocuments = subscribeToCollection(
      'documents',
      [queryBuilders.where('userId', '==', user.uid)],
      (items) => {
        setStats((current) => ({
          ...current,
          docsGenerated: items.length,
        }));
        markReady('documents');
      },
      () => markReady('documents'),
    );

    const unsubscribeGithub = subscribeToCollection(
      'githubActions',
      [queryBuilders.where('userId', '==', user.uid)],
      (items) => {
        setStats((current) => ({
          ...current,
          githubPushes: items.filter((entry) => entry.actionType === 'push').length,
        }));
        markReady('github');
      },
      () => markReady('github'),
    );

    return () => {
      unsubscribeSessions();
      unsubscribeErrors();
      unsubscribeDocuments();
      unsubscribeGithub();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) {
      setStatsLoading(false);
      return;
    }

    setStatsLoading(!Object.values(statsReadiness).every(Boolean));
  }, [statsReadiness, user?.uid]);

  const statsCards = useMemo(() => {
    return [
      { label: 'Sessions Today', value: stats.sessionsToday, note: 'Real sessions created for this signed-in account today.', trend: 'Live account activity' },
      { label: 'Errors Fixed', value: stats.errorsFixed, note: 'Applied fixes tracked from your saved error runs.', trend: 'Production issue flow' },
      { label: 'Docs Generated', value: stats.docsGenerated, note: 'README generations stored under your account.', trend: 'Knowledge base growth' },
      { label: 'GitHub Pushes', value: stats.githubPushes, note: 'Successful pushes recorded from the GitHub workspace.', trend: 'Repo delivery cadence' },
    ];
  }, [stats]);

  const displayErrors = latestErrors.slice(0, 3);
  const displayMessages = messages;
  const hasRecentErrors = displayErrors.length > 0;
  const hasAssistantHistory = displayMessages.length > 0;

  const handleImport = async (event) => {
    const files = event.target.files;
    if (!files?.length) {
      return;
    }

    setImportError('');

    try {
      await importWorkspace(files);
    } catch (error) {
      setImportError(error.message || 'Unable to import the selected files.');
    } finally {
      event.target.value = '';
    }
  };

  const handleChat = async (event) => {
    event.preventDefault();
    if (!chatPrompt.trim() || !user?.uid) {
      return;
    }

    const nextMessages = [
      ...messages,
      { role: 'user', content: chatPrompt, createdAt: new Date().toISOString() },
    ];
    setMessages(nextMessages);
    setLoadingChat(true);

    try {
      const response = await assistantChat({
        code: workspace.combinedCode,
        language: workspace.language,
        question: chatPrompt,
        history: nextMessages.slice(-8),
      });

      const assistantMessage = {
        role: 'assistant',
        content: response.data.answer,
        createdAt: new Date().toISOString(),
      };
      const savedMessages = [...nextMessages, assistantMessage];

      setMessages(savedMessages);

      const [sessionResult] = await runBestEffort([
        () => saveSession({
          id: chatSessionId,
          userId: user.uid,
          type: 'assistant',
          title: 'AI Assistant',
          language: workspace.language,
          input: {
            code: workspace.combinedCode,
            question: chatPrompt,
          },
          output: {
            messages: savedMessages,
          },
        }),
        () => ensureUsageEvent(user.uid, 'assistantChat', 1, { language: workspace.language }),
      ]);

      if (sessionResult?.status === 'fulfilled' && sessionResult.value) {
        setChatSessionId(sessionResult.value);
      }
      setChatPrompt('');
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: getErrorMessage(error, 'Algoassists could not answer right now.'),
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoadingChat(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleImport}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleImport}
        webkitdirectory=""
        directory=""
      />

      {statsLoading ? (
        <DashboardSkeleton />
      ) : (
        <>
          <section className="grid gap-5 xl:grid-cols-2 2xl:grid-cols-4">
            {statsCards.map((item) => (
              <StatsCard key={item.label} {...item} />
            ))}
          </section>

          <section className="grid gap-6 xl:grid-cols-[1.55fr_0.95fr]">
            <div className="space-y-6">
              <div className="panel-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="section-kicker">Workspace Editor</p>
                    <h2 className="mt-2 text-[26px] font-bold tracking-[-0.05em] text-ink">
                      Work from your real project files and keep every tool pointed at the same source.
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-[#555555]">
                      Upload files or a full folder, edit directly in the workspace, then run detection, explanations, docs, diagrams, and GitHub delivery from the same code state.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" className="btn-primary py-2.5" onClick={() => fileInputRef.current?.click()}>
                      <Upload size={16} />
                      Upload Files
                    </button>
                    <button type="button" className="btn-secondary py-2.5" onClick={() => folderInputRef.current?.click()}>
                      <FolderUp size={16} />
                      Upload Folder
                    </button>
                    <button type="button" className="btn-secondary py-2.5" onClick={() => navigate('/explain')}>
                      Explain Code
                    </button>
                    <button type="button" className="btn-secondary py-2.5" onClick={() => navigate('/docs')}>
                      Generate Docs
                    </button>
                  </div>
                </div>

                <div className="mt-5 rounded-[18px] border border-border bg-shell px-4 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">{workspace.path || 'untitled.js'}</p>
                      <p className="mt-1 text-sm text-muted">
                        {workspace.importedFileCount
                          ? `${workspace.importedFileCount} imported file(s) ready across the workspace`
                          : workspace.hasContent
                            ? 'Working in the active draft file. Import a folder any time to expand the workspace context.'
                            : 'No source files uploaded yet. Import your project to start running analysis and generation against real code.'}
                      </p>
                    </div>
                    <span className="pill-badge">
                      {workspace.importedAt ? `Updated ${formatDateTime(workspace.importedAt)}` : 'Not imported yet'}
                    </span>
                  </div>
                  {importError ? <p className="mt-3 text-sm text-accent">{importError}</p> : null}
                </div>

                {!workspace.hasContent ? (
                  <div className="mt-5">
                    <StatusBanner
                      tone="info"
                      title="Start by importing your codebase"
                      description="Upload source files or paste code into the editor. Nothing on this page is seeded with sample project data anymore."
                    />
                  </div>
                ) : null}

                <div className="mt-5 flex flex-wrap gap-3">
                  <select
                    value={workspace.language}
                    onChange={(event) => updateWorkspace({ language: event.target.value })}
                    className="input-surface max-w-[180px] py-2.5"
                  >
                    <option value="javascript">JavaScript</option>
                    <option value="typescript">TypeScript</option>
                    <option value="python">Python</option>
                    <option value="java">Java</option>
                    <option value="cpp">C++</option>
                    <option value="json">JSON</option>
                    <option value="html">HTML</option>
                  </select>
                  <button type="button" className="btn-primary py-2.5" onClick={() => navigate('/errors')}>
                    <SearchCheck size={16} />
                    Detect Errors
                  </button>
                  <button type="button" className="btn-secondary py-2.5" onClick={() => navigate('/github')}>
                    <Wand2 size={16} />
                    Prep GitHub
                  </button>
                </div>

                <div className="mt-5">
                  <CodeEditorPanel
                    value={workspace.code}
                    onChange={(code) => updateWorkspace({ code })}
                    language={workspace.language}
                    height="440px"
                    path={workspace.path || 'untitled.js'}
                  />
                </div>
              </div>

              <div className="panel-card p-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="panel-title">Latest Error Insights</h3>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      Your latest detection run appears here for quick follow-up after you leave the detector.
                    </p>
                  </div>
                  <Link to="/errors" className="btn-ghost px-4 py-2">
                    Open Detector
                    <ArrowRight size={16} />
                  </Link>
                </div>

                {!hasRecentErrors ? (
                  <div className="mt-5">
                    <EmptyState
                      title="No saved findings yet"
                      description="Run the detector once and the latest issues from your account will appear here for quick review."
                      action={
                        <Link to="/errors" className="btn-primary px-4 py-2.5">
                          Open Detector
                        </Link>
                      }
                    />
                  </div>
                ) : null}

                {hasRecentErrors ? (
                  <div className="mt-5 space-y-4">
                    {displayErrors.map((error, index) => (
                      <ErrorCard
                        key={`${error.line}-${index}`}
                        error={error}
                        onApply={() => {}}
                        disabled
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="space-y-6">
              <div className="panel-card p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <MessageSquareText size={20} />
                  </div>
                  <div>
                    <h3 className="panel-title">AI Assistant</h3>
                    <p className="mt-1 text-sm text-muted">Ask questions about the imported source or the code in the editor.</p>
                  </div>
                </div>

                {!hasAssistantHistory ? (
                  <div className="mt-5">
                    <StatusBanner
                      tone="info"
                      title="No assistant conversation yet"
                      description="Ask your first question and the chat history will be saved to Firestore for this signed-in account."
                    />
                  </div>
                ) : null}

                <div className="mt-6 max-h-[480px] space-y-4 overflow-y-auto pr-1">
                  {displayMessages.map((message, index) => (
                    <div
                      key={`${message.role}-${index}`}
                      className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
                    >
                      <div
                        className={
                          message.role === 'user'
                            ? 'max-w-[88%] rounded-[20px] bg-accent px-4 py-3 text-sm leading-6 text-white shadow-[0_18px_34px_rgba(232,82,74,0.18)]'
                            : 'max-w-[92%] rounded-[20px] border border-border bg-white px-4 py-3 text-sm leading-6 text-[#555555]'
                        }
                      >
                        <p>{message.content}</p>
                        <p className="mt-2 text-[11px] opacity-60">{formatDateTime(message.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <form className="mt-6 flex gap-3" onSubmit={handleChat}>
                  <input
                    value={chatPrompt}
                    onChange={(event) => setChatPrompt(event.target.value)}
                    className="input-surface min-w-0 flex-1"
                    placeholder="Ask Algoassists about the current code..."
                  />
                  <button type="submit" disabled={loadingChat} className="btn-primary px-4">
                    {loadingChat ? 'Sending...' : 'Send'}
                  </button>
                </form>
              </div>

              <div className="panel-card p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="panel-title">Workflow Checklist</h3>
                    <p className="mt-2 text-sm leading-6 text-muted">A focused operating sequence you can follow screen by screen during the final demo.</p>
                  </div>
                  <span className="pill-badge">4 steps</span>
                </div>

                <div className="mt-5 space-y-3">
                  {workflowChecklist.map((entry) => (
                    <div key={entry.title} className="hover-lift rounded-[18px] border border-border bg-white px-4 py-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-ink">{entry.title}</p>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${entry.status === 'ready' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>
                          {entry.status}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-muted">{entry.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
