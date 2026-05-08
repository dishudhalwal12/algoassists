import { useEffect, useMemo, useState } from 'react';
import { Github, GitCommitHorizontal, Link2, UploadCloud } from 'lucide-react';
import ApiSettingsButton from '../components/ApiSettingsButton';
import CodeEditorPanel from '../components/CodeEditorPanel';
import SkeletonBlock from '../components/SkeletonBlock';
import StatusBanner from '../components/StatusBanner';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '../hooks/useAuth';
import {
  githubCreatePullRequest,
  githubCreateRef,
  githubGenerateCommitMessage,
  githubListBranches,
  githubListRepos,
  githubPushChanges,
  githubRepoStatus,
} from '../lib/ai';
import { API_SETTINGS_CHANGED_EVENT, getApiSettings } from '../lib/apiSettings';
import {
  ensureUsageEvent,
  queryBuilders,
  saveGitHubAction,
  subscribeToCollection,
} from '../lib/firestore';
import { formatDateTime, getErrorMessage, runBestEffort, statusTone } from '../lib/utils';

export default function GitHub() {
  const { workspace, updateWorkspace } = useWorkspace();
  const { user } = useAuth();
  const [repos, setRepos] = useState([]);
  const [githubAccount, setGithubAccount] = useState('');
  const [selectedRepo, setSelectedRepo] = useState('');
  const [branch, setBranch] = useState('main');
  const [filePath, setFilePath] = useState(workspace.path || 'src/main.js');
  const [status, setStatus] = useState(null);
  const [commitMessage, setCommitMessage] = useState('');
  const [history, setHistory] = useState([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState(false);
  const [branches, setBranches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [connectError, setConnectError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [settings, setSettings] = useState(() => getApiSettings());

  const connected = Boolean(settings.githubToken?.trim());
  const displayRepos = repos;
  const displayStatus = status;
  const displayHistory = history;
  const displayCommitMessage = commitMessage;

  useEffect(() => {
    const syncSettings = () => setSettings(getApiSettings());

    window.addEventListener(API_SETTINGS_CHANGED_EVENT, syncSettings);
    window.addEventListener('storage', syncSettings);

    return () => {
      window.removeEventListener(API_SETTINGS_CHANGED_EVENT, syncSettings);
      window.removeEventListener('storage', syncSettings);
    };
  }, []);

  useEffect(() => {
    setFilePath(workspace.path || 'src/main.js');
  }, [workspace.path]);

  useEffect(() => {
    if (!user?.uid) {
      return undefined;
    }

    const unsubscribeHistory = subscribeToCollection(
      'githubActions',
      [queryBuilders.where('userId', '==', user.uid)],
      (items) => {
        setHistory(
          items.sort((left, right) => (right.createdAt?.seconds || 0) - (left.createdAt?.seconds || 0)),
        );
      },
      () => {},
    );

    return () => unsubscribeHistory();
  }, [user?.uid]);

  useEffect(() => {
    if (!connected) {
      setRepos([]);
      setGithubAccount('');
      setSelectedRepo('');
      setStatus(null);
      setCommitMessage('');
      setBranch('main');
      return;
    }

    setLoadingRepos(true);
    setConnectError('');
    githubListRepos({})
      .then((response) => {
        setGithubAccount(response.data.accountLogin || '');
        const nextRepos = response.data.repositories || [];
        setRepos(nextRepos);
        if (nextRepos[0] && (!selectedRepo || !nextRepos.some((repo) => repo.fullName === selectedRepo))) {
          setSelectedRepo(nextRepos[0].fullName);
          setBranch(nextRepos[0].defaultBranch || 'main');
        }
      })
      .catch((error) => setConnectError(getErrorMessage(error)))
      .finally(() => setLoadingRepos(false));
  }, [connected]);

  useEffect(() => {
    if (!connected || !selectedRepo) {
      setBranches([]);
      return;
    }

    setLoadingBranches(true);
    githubListBranches({ repoFullName: selectedRepo })
      .then((response) => {
        const nextBranches = response.data.branches || [];
        setBranches(nextBranches);
        if (nextBranches.length > 0 && !nextBranches.some((b) => b.name === branch)) {
          setBranch(nextBranches[0].name);
        }
      })
      .catch((error) => console.error('Failed to load branches:', error))
      .finally(() => setLoadingBranches(false));
  }, [connected, selectedRepo]);

  const selectedRepoMeta = useMemo(
    () => displayRepos.find((repo) => repo.fullName === selectedRepo) || displayRepos[0],
    [displayRepos, selectedRepo],
  );

  const fetchStatus = async () => {
    if (!selectedRepo) {
      return;
    }

    if (!connected) {
      setConnectError('Add a GitHub personal access token in Settings before loading repository status.');
      return;
    }

    setLoadingStatus(true);
    setConnectError('');

    try {
      const response = await githubRepoStatus({
        repoFullName: selectedRepo,
        branch,
        filePath,
        draftContent: workspace.code,
      });
      setStatus(response.data);
    } catch (error) {
      setConnectError(getErrorMessage(error, 'Unable to load repository status.'));
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleGenerateMessage = async () => {
    if (!selectedRepo) {
      return;
    }

    if (!connected) {
      setConnectError('Add a GitHub personal access token in Settings before generating a commit message.');
      return;
    }

    setLoadingMessage(true);
    setConnectError('');

    try {
      const response = await githubGenerateCommitMessage({
        repoFullName: selectedRepo,
        branch,
        filePath,
        draftContent: workspace.code,
        diffSummary: status?.diffSummary || '',
      });
      setCommitMessage(response.data.message);
      await runBestEffort([
        () => ensureUsageEvent(user.uid, 'githubCommitMessage', 1, { repo: selectedRepo }),
      ]);
    } catch (error) {
      setConnectError(getErrorMessage(error, 'Unable to generate a commit message.'));
    } finally {
      setLoadingMessage(false);
    }
  };

  const handlePush = async () => {
    if (!selectedRepo || !branch) {
      return;
    }

    if (!connected) {
      setConnectError('Add a GitHub personal access token in Settings before pushing changes.');
      return;
    }

    setPushing(true);
    setConnectError('');
    setSuccessMessage('');

    try {
      let activeCommitMessage = displayCommitMessage;
      if (!activeCommitMessage.trim()) {
        setLoadingMessage(true);
        const genResponse = await githubGenerateCommitMessage({
          repoFullName: selectedRepo,
          branch,
          filePath,
          draftContent: workspace.code,
          diffSummary: status?.diffSummary || '',
        });
        activeCommitMessage = genResponse.data.message;
        setCommitMessage(activeCommitMessage);
        setLoadingMessage(false);
      }

      // 1. Get status to have the latest SHA
      const statusResponse = await githubRepoStatus({
        repoFullName: selectedRepo,
        branch,
        filePath,
        draftContent: workspace.code,
      });
      const baseSha = statusResponse.data.latestCommitSha;

      // 2. Create a feature branch
      const featureBranch = `algoassist-patch-${Date.now()}`;
      await githubCreateRef({
        repoFullName: selectedRepo,
        branch: featureBranch,
        sha: baseSha,
      });

      // 3. Push to feature branch
      const pushResponse = await githubPushChanges({
        repoFullName: selectedRepo,
        branch: featureBranch,
        filePath,
        content: workspace.code,
        message: activeCommitMessage,
      });

      // 4. Create Pull Request
      const prResponse = await githubCreatePullRequest({
        repoFullName: selectedRepo,
        title: activeCommitMessage,
        head: featureBranch,
        base: branch,
        body: `### Algoassists Update\n\nGenerated changes for \`${filePath}\`.\n\n**Commit Message:** ${activeCommitMessage}`,
      });

      setSuccessMessage(`Successfully created Pull Request #${prResponse.data.number}`);

      await runBestEffort([
        () => saveGitHubAction({
          userId: user.uid,
          repo: selectedRepo,
          branch,
          actionType: 'pull_request',
          message: activeCommitMessage,
          commitSha: pushResponse.data.commitSha,
          filesChanged: [filePath],
          status: 'success',
          meta: { prUrl: prResponse.data.htmlUrl, prNumber: prResponse.data.number },
        }),
        () => ensureUsageEvent(user.uid, 'githubPush', 1, { repo: selectedRepo, filePath }),
      ]);
      await fetchStatus();
    } catch (error) {
      setConnectError(getErrorMessage(error, 'Push and PR creation failed.'));
    } finally {
      setPushing(false);
      setLoadingMessage(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
      <section className="space-y-6">
        <div className="hero-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Github size={20} />
              </div>
              <div>
                <h2 className="panel-title">Repository Connection</h2>
                <p className="mt-1 text-sm text-muted">
                  Keep real GitHub integration intact while maintaining a complete repository workflow surface from the moment the page loads.
                </p>
              </div>
            </div>
            {connected ? (
              <span className="rounded-full bg-success/10 px-4 py-2 text-sm font-semibold text-success">
                Token ready for {githubAccount || 'GitHub'}
              </span>
            ) : (
              <ApiSettingsButton />
            )}
          </div>

          {!connected ? (
            <div className="mt-5">
              <StatusBanner
                tone="info"
                title="GitHub token is required"
                description="Add a fine-grained GitHub personal access token in Settings to load repositories, inspect live status, and push changes."
              />
            </div>
          ) : null}

          {connectError ? <p className="mt-4 text-sm text-accent">{connectError}</p> : null}
          {successMessage ? (
            <div className="mt-4">
              <StatusBanner
                tone="success"
                title="Pull Request Created"
                description={successMessage}
              />
            </div>
          ) : null}

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <select
              value={selectedRepo}
              onChange={(event) => setSelectedRepo(event.target.value)}
              className="input-surface"
            >
              <option value="">
                {loadingRepos
                  ? 'Loading repositories...'
                  : connected
                    ? 'Select repository'
                    : 'Add token in Settings first'}
              </option>
              {displayRepos.map((repo) => (
                <option key={repo.fullName} value={repo.fullName}>
                  {repo.fullName}
                </option>
              ))}
            </select>
            <select
              value={branch}
              onChange={(event) => setBranch(event.target.value)}
              className="input-surface"
              disabled={loadingBranches || !selectedRepo}
            >
              <option value="">
                {loadingBranches
                  ? 'Loading branches...'
                  : selectedRepo
                    ? 'Select base branch'
                    : 'Select repo first'}
              </option>
              {branches.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              value={filePath}
              onChange={(event) => setFilePath(event.target.value)}
              className="input-surface"
              placeholder="File path"
            />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={fetchStatus}
              disabled={!selectedRepo || loadingStatus}
              className="btn-ghost py-2.5"
            >
              {loadingStatus ? 'Loading Status...' : 'Load Repo Status'}
            </button>
            <button
              type="button"
              onClick={() => setFilePath(workspace.path || 'src/main.js')}
              className="btn-ghost py-2.5"
            >
              Use Active File Path
            </button>
            <button
              type="button"
              onClick={handleGenerateMessage}
              disabled={loadingMessage || !connected}
              className="btn-secondary py-2.5"
            >
              {loadingMessage ? 'Generating...' : 'Generate Commit Message'}
            </button>
            <button
              type="button"
              onClick={handlePush}
              disabled={!selectedRepo || !branch || !filePath || pushing || !connected}
              className="btn-primary py-2.5"
            >
              <UploadCloud size={16} />
              {pushing ? 'Creating PR...' : 'Push & Create Pull Request'}
            </button>
          </div>
        </div>

        <div className="panel-card p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="panel-title">Draft File</h3>
              <p className="mt-1 text-sm text-muted">
                The active workspace file becomes the content compared against and pushed to the selected repository path.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => updateWorkspace({ language: selectedRepoMeta?.language || workspace.language })}
                className="btn-secondary py-2.5"
              >
                Sync Language
              </button>
              <button
                type="button"
                onClick={() => {
                  if (displayStatus?.remoteFileExists) {
                    updateWorkspace({
                      code: displayStatus.remoteContent || '',
                      title: filePath,
                      language: selectedRepoMeta?.language || workspace.language,
                    });
                  }
                }}
                disabled={!displayStatus?.remoteFileExists}
                className="btn-ghost py-2.5"
              >
                Load Remote File
              </button>
            </div>
          </div>
          <div className="mt-5">
            <CodeEditorPanel
              value={workspace.code}
              onChange={(code) => updateWorkspace({ code })}
              language={workspace.language}
              path={filePath}
              height="440px"
            />
          </div>
        </div>

        <div className="panel-card p-6">
          <div className="flex items-center gap-3">
            <GitCommitHorizontal size={18} className="text-accent" />
              <h3 className="panel-title">Commit Message</h3>
            </div>
          <textarea
            value={displayCommitMessage}
            onChange={(event) => setCommitMessage(event.target.value)}
            rows={4}
            className="input-surface mt-4"
            placeholder="Generate a message from the live diff summary, or write your own."
          />
        </div>
      </section>

      <section className="space-y-6">
        <div className="panel-card p-6">
          <h3 className="panel-title">Repository Status</h3>
          {loadingStatus ? (
            <div className="mt-5 space-y-4">
              <SkeletonBlock className="h-24 w-full rounded-[18px]" />
              <SkeletonBlock className="h-20 w-full rounded-[18px]" />
              <SkeletonBlock className="h-20 w-full rounded-[18px]" />
            </div>
          ) : !connected ? (
            <div className="mt-5">
              <StatusBanner
                tone="info"
                title="GitHub token is missing"
                description="Add a GitHub personal access token in Settings, then choose a repository and load live repository status."
              />
            </div>
          ) : displayStatus ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-[18px] bg-shell p-4">
                <p className="text-sm font-semibold text-ink">{displayStatus.repoName}</p>
                <p className="mt-1 text-sm text-muted">Branch: {displayStatus.branch}</p>
                <p className="mt-1 text-sm text-muted">Last commit: {displayStatus.lastCommit?.message || 'No commit found'}</p>
                <p className="mt-1 text-sm text-muted">
                  Remote file: {displayStatus.remoteFileExists ? 'found and compared' : 'not found yet'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Changed files</p>
                <div className="mt-3 space-y-2">
                  {(displayStatus.changedFiles || []).map((file) => (
                    <div key={file.path} className="hover-lift flex items-center justify-between rounded-[18px] border border-border bg-white px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium text-ink">{file.path}</p>
                        <p className="mt-1 text-xs text-muted">{file.summary}</p>
                      </div>
                      <span className="pill-badge">+{file.additions} / -{file.deletions}</span>
                    </div>
                  ))}
                  {!displayStatus.changedFiles?.length ? (
                    <StatusBanner
                      tone="success"
                      title="No diff detected"
                      description="The draft editor content currently matches the selected file in the repository."
                    />
                  ) : null}
                </div>
              </div>
              <div className="rounded-[18px] border border-border bg-white px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Diff summary</p>
                <p className="mt-3 text-sm leading-6 text-[#555555]">{displayStatus.diffSummary}</p>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <StatusBanner
                tone="warning"
                title="No repository loaded yet"
                description="Choose a repo, branch, and file path, then load repo status to see the real diff summary and latest commit."
              />
            </div>
          )}
        </div>

        <div className="panel-card p-6">
          <div className="flex items-center gap-3">
            <Link2 size={18} className="text-accent" />
            <h3 className="panel-title">Recent GitHub Activity</h3>
          </div>
          <div className="mt-5 space-y-3">
            {displayHistory.length ? (
              displayHistory.slice(0, 5).map((entry) => (
                <div key={entry.id} className="hover-lift rounded-[18px] border border-border bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">{entry.message}</p>
                      <p className="mt-1 text-xs text-muted">{entry.repo} • {entry.branch}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone(entry.status)}`}>
                      {entry.status}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-muted">
                    Commit {entry.commitSha || 'pending'} • {formatDateTime(entry.createdAt)}
                  </p>
                </div>
              ))
            ) : (
              <StatusBanner
                tone="warning"
                title="No GitHub pushes yet"
                description="Your successful push history will appear here once a repository is connected and a file has been published."
              />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
