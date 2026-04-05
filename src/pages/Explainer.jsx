import { useEffect, useState } from 'react';
import { Lightbulb, NotebookPen } from 'lucide-react';
import CodeEditorPanel from '../components/CodeEditorPanel';
import EmptyState from '../components/EmptyState';
import SkeletonBlock from '../components/SkeletonBlock';
import StatusBanner from '../components/StatusBanner';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '../hooks/useAuth';
import { explainCode } from '../lib/ai';
import { ensureUsageEvent, queryBuilders, saveSession, subscribeToCollection } from '../lib/firestore';
import { formatDateTime, getErrorMessage, runBestEffort } from '../lib/utils';

export default function Explainer() {
  const { workspace, updateWorkspace } = useWorkspace();
  const { user } = useAuth();
  const [explanations, setExplanations] = useState([]);
  const [retrieval, setRetrieval] = useState({ enabled: false, examples: [] });
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);

  useEffect(() => {
    if (!user?.uid) {
      return undefined;
    }

    const unsubscribe = subscribeToCollection(
      'sessions',
      [queryBuilders.where('userId', '==', user.uid)],
      (items) => {
        setHistory(
          items
            .filter((item) => item.type === 'explanation')
            .sort((left, right) => (right.createdAt?.seconds || 0) - (left.createdAt?.seconds || 0)),
        );
      },
      () => {},
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const displayExplanations = explanations;
  const displayRetrieval = retrieval;
  const displayHistory = history;
  const showingPreview = !hasRun && !displayExplanations.length;

  const handleExplain = async () => {
    if (!user?.uid || !workspace.code.trim()) {
      setErrorMessage('Upload or paste code before asking for an explanation.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const response = await explainCode({
        code: workspace.code,
        language: workspace.language,
      });

      const nextExplanations = response.data.lines || [];
      const nextRetrieval = response.data.retrieval || { enabled: false, examples: [] };
      setExplanations(nextExplanations);
      setRetrieval(nextRetrieval);
      setHasRun(true);

      await runBestEffort([
        () => saveSession({
          userId: user.uid,
          type: 'explanation',
          title: `Explainer • ${workspace.path}`,
          language: workspace.language,
          input: {
            path: workspace.path,
            code: workspace.code,
          },
          output: {
            lines: nextExplanations,
            retrieval: nextRetrieval,
          },
        }),
        () => ensureUsageEvent(user.uid, 'explainCode', 1, { language: workspace.language }),
      ]);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Unable to explain this code right now.'));
    } finally {
      setLoading(false);
    }
  };

  const openHistoryEntry = (entry) => {
    const savedOutput = Array.isArray(entry.output)
      ? { lines: entry.output, retrieval: { enabled: false, examples: [] } }
      : entry.output || { lines: [], retrieval: { enabled: false, examples: [] } };

    setExplanations(savedOutput.lines || []);
    setRetrieval(savedOutput.retrieval || { enabled: false, examples: [] });
    setHasRun(true);
  };

  return (
    <div className="space-y-6">
      <section className="hero-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="soft-stat-chip">
              <Lightbulb size={14} />
              Code explainer
            </span>
            <h2 className="mt-4 text-[30px] font-bold tracking-[-0.06em] text-ink">
              Turn unfamiliar source into a clean narrative your team or client can follow in minutes.
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-[#555555]">
              The explainer produces line-by-line commentary, backed by retrieval examples when available, so code review and walkthroughs stay clear from the start.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExplain}
            disabled={loading}
            className="btn-primary mt-1"
          >
            {loading ? 'Explaining...' : 'Explain This Code'}
          </button>
        </div>
      </section>

      {errorMessage ? (
        <StatusBanner
          tone="error"
          title="Live explanation hit an error"
          description={`${errorMessage} The latest walkthrough remains visible so you can keep reviewing the code path while the request is being checked.`}
        />
      ) : null}

      {showingPreview ? (
        <StatusBanner
          tone="info"
          title="Explanation is ready"
          description="Run the explainer with the current workspace and the generated walkthrough will appear here."
        />
      ) : null}

      <section className="panel-card p-6">
        <CodeEditorPanel
          value={workspace.code}
          onChange={(code) => updateWorkspace({ code })}
          language={workspace.language}
          height="360px"
          path={workspace.path}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="panel-card p-6">
          <div className="flex items-center gap-3">
            <Lightbulb size={18} className="text-accent" />
            <h2 className="panel-title">Line-by-line explanation</h2>
          </div>
          <div className="mt-5 space-y-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="rounded-[18px] border border-border bg-white p-4">
                  <SkeletonBlock className="h-16 w-full rounded-[16px]" />
                  <SkeletonBlock className="mt-3 h-3 w-full" />
                  <SkeletonBlock className="mt-2 h-3 w-5/6" />
                </div>
              ))
            ) : displayExplanations.length ? (
              displayExplanations.map((item, index) => (
                <div key={`${item.line}-${index}`} className="hover-lift rounded-[18px] border border-border bg-white p-4">
                  <div className="rounded-[14px] bg-shell px-4 py-3 font-mono text-xs text-ink">{item.snippet}</div>
                  <p className="mt-3 text-sm leading-6 text-[#555555]">
                    <span className="font-semibold text-ink">Line {item.line}:</span> {item.explanation}
                  </p>
                </div>
              ))
            ) : (
              <EmptyState
                title="No explanation yet"
                description="Generate a beginner-friendly breakdown and each explained line will appear here."
              />
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="panel-card p-6">
            <h3 className="panel-title">Related Examples</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Dataset-backed matches that help ground the explanation before the final walkthrough is returned.
            </p>
            <div className="mt-5 space-y-3">
              {displayRetrieval?.enabled && displayRetrieval.examples?.length ? (
                displayRetrieval.examples.map((example) => (
                  <div key={`${example.slug}-${example.language}`} className="hover-lift rounded-[18px] border border-border bg-white p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-sm font-semibold text-ink">{example.title}</p>
                      <span className="pill-badge">{example.difficulty}</span>
                      <span className="text-[11px] uppercase tracking-[0.2em] text-muted">
                        Match {Math.round((example.score || 0) * 100)}%
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-muted">{example.summary}</p>
                    <div className="mt-3 rounded-[14px] bg-shell px-4 py-3 text-sm leading-6 text-[#555555]">
                      {example.explanation}
                    </div>
                    <div className="mt-3 rounded-[14px] border border-border bg-[#fcfcfb] px-4 py-3 font-mono text-xs leading-6 text-ink">
                      {example.solution}
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="No retrieved examples yet"
                  description="Run the explainer and the closest dataset matches will appear here when the code overlaps with the indexed examples."
                />
              )}
            </div>
          </div>

          <div className="panel-card p-6">
            <div className="flex items-center gap-3">
              <NotebookPen size={18} className="text-accent" />
              <h3 className="panel-title">Recent Explanation Sessions</h3>
            </div>
            <div className="mt-5 space-y-3">
              {displayHistory.length ? (
                displayHistory.slice(0, 5).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => openHistoryEntry(entry)}
                    className="hover-lift w-full rounded-[18px] border border-border bg-white p-4 text-left"
                  >
                    <p className="text-sm font-semibold text-ink">{entry.title}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted">
                      {entry.language} • {formatDateTime(entry.createdAt)}
                    </p>
                  </button>
                ))
              ) : (
                <EmptyState
                  title="No saved explanations yet"
                  description="Explanation runs are stored in your session history so you can reopen them here."
                  compact
                />
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
