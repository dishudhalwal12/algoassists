import { useEffect, useMemo, useRef, useState } from 'react';
import { SearchCheck, ShieldAlert, Wand2 } from 'lucide-react';
import CodeEditorPanel from '../components/CodeEditorPanel';
import EmptyState from '../components/EmptyState';
import ErrorCard from '../components/ErrorCard';
import SkeletonBlock from '../components/SkeletonBlock';
import StatusBanner from '../components/StatusBanner';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '../hooks/useAuth';
import { applySuggestedFix, detectErrors } from '../lib/ai';
import { ensureUsageEvent, saveErrorRun, saveSession } from '../lib/firestore';
import { getErrorMessage, runBestEffort } from '../lib/utils';

const sampleHtmlPage = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Algoassists HTML Detector Test</title>
    <style>
      body {
        margin: 0;
        font-family: "Segoe UI", sans-serif;
        background: linear-gradient(135deg, #f5f7ff 0%, #eefbf6 100%);
        color: #172033;
      }

      .hero {
        max-width: 960px;
        margin: 48px auto;
        padding: 32px;
        background: white;
        border-radius: 24px;
        box-shadow: 0 20px 60px rgba(23, 32, 51, 0.12);
      }

      .hero-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 24px;
      }

      .card {
        padding: 20px;
        border: 1px solid #dbe2f0;
        border-radius: 18px;
        background: #f8fbff;
      }

      .cta {
        margin-top: 24px;
        padding: 12px 18px;
        border: none;
        border-radius: 999px;
        background: #1d4ed8;
        color: white;
        font-size: 16px;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <main class="hero">
      <p id="status-message">Detector smoke test page</p>
      <p id="status-message">This duplicate id is intentional for testing.</p>

      <h1>Algoassists HTML sample</h1>
      <p>
        Use this page to verify whether the detector can spot basic markup, accessibility, and behavior issues.
      </p>

      <div class="hero-grid">
        <section class="card">
          <h2>Release Summary</h2>
          <img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80">
          <p>Hero image is missing alt text on purpose.</p>
        </section>

        <section class="card">
          <h2>Quick Contact</h2>
          <form>
            <label>Name</label>
            <input type="text" id="name" placeholder="Your name" />

            <label>Email</label>
            <input type="email" id="email" placeholder="name@example.com" />

            <button class="cta" onclick="submitContact()">Send update</button>
          </form>
        </section>
      </div>
    </main>
  </body>
</html>`;

export default function ErrorDetector() {
  const { workspace, updateWorkspace } = useWorkspace();
  const { user } = useAuth();
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef([]);
  const [fileName, setFileName] = useState(workspace.title);
  const [language, setLanguage] = useState(workspace.language);
  const [errors, setErrors] = useState([]);
  const [mlSummary, setMlSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const displayErrors = errors;
  const displayMlSummary = mlSummary;
  const showingPreview = !hasRun && !loading;
  const highestRiskFile = displayMlSummary?.fileRisks?.[0];

  useEffect(() => {
    setFileName(workspace.path || workspace.title);
    setLanguage(workspace.language);
  }, [workspace.language, workspace.path, workspace.title]);

  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) {
      return;
    }

    decorationsRef.current = editorRef.current.deltaDecorations(
      decorationsRef.current,
      displayErrors.map((error) => ({
        range: new monacoRef.current.Range(error.line, 1, error.line, 1),
        options: {
          isWholeLine: false,
          className: 'bg-transparent',
          inlineClassName: 'border-b-2 border-accent',
          linesDecorationsClassName: 'border-l-2 border-accent',
          hoverMessage: { value: error.message },
        },
      })),
    );
  }, [displayErrors]);

  const metrics = useMemo(
    () => [
      { label: 'Open Findings', value: displayErrors.length, note: showingPreview ? 'Preview queue' : 'Live results' },
      { label: 'Highest Risk', value: `${Math.round((highestRiskFile?.score || 0) * 100)}%`, note: highestRiskFile?.path || 'No file flagged' },
      { label: 'Model Version', value: displayMlSummary?.modelVersion || 'n/a', note: 'Risk classifier' },
    ],
    [displayErrors.length, displayMlSummary?.modelVersion, highestRiskFile?.path, highestRiskFile?.score, showingPreview],
  );

  const handleDetect = async () => {
    if (!user?.uid || !workspace.code.trim()) {
      setErrorMessage('Upload or paste code before running detection.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setMlSummary(null);

    try {
      const response = await detectErrors({
        code: workspace.code,
        language,
        fileName: fileName || workspace.path,
      });

      const nextErrors = response.data.errors || [];
      const nextMl = response.data.ml || null;
      setErrors(nextErrors);
      setMlSummary(nextMl);
      setHasRun(true);
      updateWorkspace({ language, title: fileName || workspace.path });

      await runBestEffort([
        () => saveErrorRun({
          userId: user.uid,
          language,
          sourceCode: workspace.code,
          errors: nextErrors,
          fixedCount: 0,
          ml: nextMl,
        }),
        () => saveSession({
          userId: user.uid,
          type: 'error-detection',
          title: `Error scan • ${fileName || workspace.path}`,
          language,
          input: {
            path: fileName || workspace.path,
            code: workspace.code,
          },
          output: {
            errors: nextErrors,
            ml: nextMl,
          },
        }),
        () => ensureUsageEvent(user.uid, 'detectErrors', 1, { fileName, language }),
      ]);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Detection failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFix = async (error) => {
    if (!user?.uid || showingPreview) {
      return;
    }

    setApplying(true);
    setErrorMessage('');

    try {
      const response = await applySuggestedFix({
        code: workspace.code,
        error,
        language,
      });

      const fixedCode = response.data.code;
      const remainingErrors = errors.filter((item) => item !== error);
      updateWorkspace({ code: fixedCode, language, title: fileName || workspace.path });
      setErrors(remainingErrors);

      await runBestEffort([
        () => saveErrorRun({
          userId: user.uid,
          language,
          sourceCode: fixedCode,
          errors: remainingErrors,
          fixedCount: 1,
          ml: mlSummary,
        }),
        () => ensureUsageEvent(user.uid, 'applyFix', 1, { line: error.line, language }),
      ]);
    } catch (submissionError) {
      setErrorMessage(getErrorMessage(submissionError, 'Unable to apply the suggested fix.'));
    } finally {
      setApplying(false);
    }
  };

  const handleFixAll = async () => {
    if (!user?.uid || !errors.length) {
      return;
    }

    setApplying(true);
    setErrorMessage('');
    let currentCode = workspace.code;

    try {
      for (const error of errors) {
        const response = await applySuggestedFix({
          code: currentCode,
          error,
          language,
        });

        currentCode = response.data.code;
      }

      updateWorkspace({ code: currentCode, language, title: fileName || workspace.path });

      await runBestEffort([
        () => saveErrorRun({
          userId: user.uid,
          language,
          sourceCode: currentCode,
          errors: [],
          fixedCount: errors.length,
          ml: mlSummary,
        }),
        () => ensureUsageEvent(user.uid, 'fixAllErrors', errors.length, { fileName, language }),
      ]);
      setErrors([]);
    } catch (submissionError) {
      setErrorMessage(getErrorMessage(submissionError, 'Unable to apply all fixes.'));
    } finally {
      setApplying(false);
    }
  };

  const handleLoadSampleHtml = () => {
    setLanguage('html');
    setFileName('detector-test.html');
    setErrors([]);
    setMlSummary(null);
    setErrorMessage('');
    setHasRun(false);
    updateWorkspace({
      title: 'detector-test.html',
      language: 'html',
      code: sampleHtmlPage,
    });
  };

  return (
    <div className="space-y-6">
      <section className="hero-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="soft-stat-chip">
              <ShieldAlert size={14} />
              Error analysis
            </span>
            <h2 className="mt-4 text-[30px] font-bold tracking-[-0.06em] text-ink">
              Highlight likely bugs, rank risky files, and move straight into suggested fixes.
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-[#555555]">
              Detection runs update this page instantly, with risk insights, finding cards, and remediation details kept visible so the workflow remains easy to review at a glance.
            </p>
          </div>
          <button type="button" onClick={handleDetect} disabled={loading} className="btn-primary py-2.5">
            <SearchCheck size={16} />
            {loading ? 'Running Detection...' : 'Run Detection'}
          </button>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {metrics.map((item) => (
          <div key={item.label} className="metric-card">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">{item.label}</p>
            <p className="mt-3 text-[30px] font-bold tracking-[-0.05em] text-ink">{item.value}</p>
            <p className="mt-2 text-sm leading-6 text-muted">{item.note}</p>
          </div>
        ))}
      </section>

      <section className="panel-card p-5">
        <div className="flex flex-wrap gap-3">
          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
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
          <input
            value={fileName}
            onChange={(event) => setFileName(event.target.value)}
            className="input-surface min-w-[220px] flex-1 py-2.5"
            placeholder="File name"
          />
          <button type="button" onClick={handleLoadSampleHtml} className="btn-secondary py-2.5">
            Load Sample HTML
          </button>
          <button type="button" onClick={handleDetect} disabled={loading} className="btn-secondary py-2.5">
            <SearchCheck size={16} />
            Refresh Scan
          </button>
        </div>
        {workspace.importedFileCount ? (
          <p className="mt-3 text-sm text-muted">
            Active file: {workspace.path} • Imported source context: {workspace.importedFileCount} file(s)
          </p>
        ) : null}
      </section>

      {errorMessage ? (
        <StatusBanner
          tone="error"
          title="Live detection hit an error"
          description={`${errorMessage} If this was a transient backend issue, rerun detection. Any successful findings from the current session will stay visible below.`}
        />
      ) : null}

      {showingPreview ? (
        <StatusBanner
          tone="info"
          title="Detection is ready"
          description="Run the detector against the current workspace to create the first saved scan for this account."
        />
      ) : null}

      {!showingPreview && !loading && !displayErrors.length ? (
        <StatusBanner
          tone="success"
          title="No open findings in the latest run"
          description="The most recent scan did not return any actionable issues for this file."
        />
      ) : null}

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="panel-card p-5">
          <CodeEditorPanel
            value={workspace.code}
            onChange={(code) => updateWorkspace({ code })}
            language={language}
            height="640px"
            path={fileName}
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              monacoRef.current = monaco;
            }}
          />
        </div>

        <div className="space-y-6">
          <div className="panel-card p-6">
            <h2 className="panel-title">Risk Summary</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              File-level signals help you explain why a module deserves attention before you walk through the individual fixes.
            </p>
            {displayMlSummary?.enabled && displayMlSummary.fileRisks?.length ? (
              <div className="mt-5 space-y-3">
                <div className="rounded-[18px] border border-border bg-shell px-4 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="pill-badge">ML Risk Summary</span>
                    <span className="text-xs uppercase tracking-[0.2em] text-muted">
                      {displayMlSummary.modelVersion}
                    </span>
                  </div>
                  {displayMlSummary.overview ? (
                    <p className="mt-3 text-sm leading-6 text-muted">{displayMlSummary.overview}</p>
                  ) : null}
                </div>
                {displayMlSummary.fileRisks.slice(0, 3).map((file) => (
                  <div key={file.path} className="hover-lift rounded-[18px] border border-border bg-white px-4 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{file.path}</p>
                      <span className="pill-badge">Risk {Math.round((file.score || 0) * 100)}%</span>
                    </div>
                    <p className="mt-2 text-xs uppercase tracking-[0.18em] text-muted">{file.language}</p>
                    <p className="mt-3 text-sm leading-6 text-muted">
                      {file.topMetrics?.length
                        ? `Top signals: ${file.topMetrics.map((metric) => `${metric.name}=${metric.value}`).join(' • ')}`
                        : 'No strong metric drivers were returned.'}
                    </p>
                  </div>
                ))}
              </div>
            ) : loading ? (
              <div className="mt-5">
                <SkeletonBlock className="h-24 w-full rounded-[20px]" />
              </div>
            ) : (
              <div className="mt-5">
                <EmptyState
                  title="Risk summary will appear here"
                  description="After a live detection run, the ML file-risk summary will explain which files deserve the most attention."
                  compact
                />
              </div>
            )}
          </div>

          <div className="panel-card p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="panel-title">Error List</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Review the suggested fixes one by one or apply the full batch after the walkthrough.
                </p>
              </div>
              <button
                type="button"
                onClick={handleFixAll}
                disabled={!errors.length || applying}
                className="btn-primary px-4 py-2.5"
              >
                <Wand2 size={16} />
                {applying ? 'Applying...' : 'Fix All'}
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {loading ? (
                Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="panel-card p-5">
                    <SkeletonBlock className="h-6 w-24" />
                    <SkeletonBlock className="mt-4 h-3 w-full" />
                    <SkeletonBlock className="mt-2 h-3 w-5/6" />
                    <SkeletonBlock className="mt-4 h-20 w-full rounded-[18px]" />
                  </div>
                ))
              ) : (
                displayErrors.map((error, index) => (
                  <ErrorCard
                    key={`${error.line}-${index}`}
                    error={error}
                    onApply={() => handleApplyFix(error)}
                    disabled={applying}
                  />
                ))
              )}
            </div>
            {!loading && !displayErrors.length ? (
              <EmptyState
                title="No findings to review"
                description="Run detection to populate this list, then apply fixes one by one or in a batch."
                compact
              />
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
