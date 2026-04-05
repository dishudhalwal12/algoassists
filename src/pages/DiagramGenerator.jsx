import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, RefreshCw, Workflow } from 'lucide-react';
import CodeEditorPanel from '../components/CodeEditorPanel';
import EmptyState from '../components/EmptyState';
import SkeletonBlock from '../components/SkeletonBlock';
import StatusBanner from '../components/StatusBanner';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '../hooks/useAuth';
import { generateDiagram } from '../lib/ai';
import {
  ensureUsageEvent,
  queryBuilders,
  saveDiagramOutput,
  saveSession,
  subscribeToCollection,
} from '../lib/firestore';
import { downloadText, formatDateTime, getErrorMessage, runBestEffort } from '../lib/utils';

export default function DiagramGenerator() {
  const { workspace, updateWorkspace } = useWorkspace();
  const { user } = useAuth();
  const mermaidRef = useRef(null);
  const [diagram, setDiagram] = useState('');
  const [svg, setSvg] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [renderError, setRenderError] = useState('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const displayDiagram = diagram;
  const displayHistory = history;
  const showingPreview = !hasGenerated && !diagram;
  const diagramId = useMemo(
    () => `diagram-${displayDiagram.replace(/\W/g, '').slice(0, 24) || Date.now()}`,
    [displayDiagram],
  );

  useEffect(() => {
    if (!displayDiagram) {
      setSvg('');
      setRenderError('');
      return;
    }

    let cancelled = false;

    const renderDiagram = async () => {
      try {
        if (!mermaidRef.current) {
          const mermaidModule = await import('mermaid');
          mermaidModule.default.initialize({
            startOnLoad: false,
            theme: 'neutral',
          });
          mermaidRef.current = mermaidModule.default;
        }

        if (typeof mermaidRef.current.parse === 'function') {
          await mermaidRef.current.parse(displayDiagram);
        }
        const result = await mermaidRef.current.render(diagramId, displayDiagram);
        if (!cancelled) {
          setSvg(result.svg);
          setRenderError('');
        }
      } catch (error) {
        if (!cancelled) {
          setSvg('');
          setRenderError(error?.message || 'Generated Mermaid output was invalid.');
        }
      }
    };

    renderDiagram();

    return () => {
      cancelled = true;
    };
  }, [diagramId, displayDiagram]);

  useEffect(() => {
    if (!user?.uid) {
      return undefined;
    }

    const unsubscribe = subscribeToCollection(
      'diagrams',
      [queryBuilders.where('userId', '==', user.uid)],
      (items) => {
        setHistory(
          items.sort((left, right) => (right.createdAt?.seconds || 0) - (left.createdAt?.seconds || 0)),
        );
      },
      () => {},
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const handleGenerate = async () => {
    if (!user?.uid || !workspace.hasContent) {
      setErrorMessage('Upload or paste code before generating a diagram.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const response = await generateDiagram({
        code: workspace.combinedCode,
        language: workspace.language,
      });

      const mermaidDefinition = response.data.mermaid || '';
      setDiagram(mermaidDefinition);
      setRenderError('');
      setHasGenerated(true);

      await runBestEffort([
        () => saveDiagramOutput({
          userId: user.uid,
          sourceCode: workspace.combinedCode,
          diagramType: response.data.diagramType || 'flowchart',
          mermaid: mermaidDefinition,
        }),
        () => saveSession({
          userId: user.uid,
          type: 'diagram',
          title: `Diagram • ${workspace.path}`,
          language: workspace.language,
          input: {
            activeFilePath: workspace.path,
            codeContext: workspace.combinedCode,
          },
          output: mermaidDefinition,
        }),
        () => ensureUsageEvent(user.uid, 'generateDiagram', 1, { language: workspace.language }),
      ]);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Unable to generate a Mermaid diagram right now.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <section className="space-y-6">
        <div className="hero-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Workflow size={20} />
            </div>
            <div>
              <h2 className="panel-title">Diagram Generator</h2>
              <p className="mt-1 text-sm text-muted">Convert code context into architecture and flow visuals that already look presentation-ready.</p>
            </div>
          </div>

          <div className="mt-6">
            <CodeEditorPanel
              value={workspace.code}
              onChange={(code) => updateWorkspace({ code })}
              language={workspace.language}
              height="320px"
              path={workspace.path}
            />
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="btn-primary"
            >
              {loading ? 'Generating Diagram...' : 'Generate Diagram'}
            </button>
          </div>
        </div>

        {errorMessage ? (
        <StatusBanner
          tone="error"
          title="Live diagram generation hit an error"
          description={`${errorMessage} The latest visual remains available below so you can keep reviewing the flow while the request is being checked.`}
        />
      ) : null}

      {showingPreview ? (
        <StatusBanner
          tone="info"
          title="Diagram generation is ready"
          description="Generate a Mermaid definition from the current workspace and the rendered SVG will appear here."
        />
      ) : null}

      {renderError ? (
        <StatusBanner
          tone="warning"
          title="Mermaid validation failed"
          description={`${renderError} You can keep the generated source below, edit the active file, and regenerate the diagram.`}
        />
      ) : null}

        <div className="panel-card p-6">
          <h3 className="panel-title">Saved Diagrams</h3>
          <div className="mt-5 space-y-3">
            {displayHistory.length ? (
              displayHistory.slice(0, 5).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setDiagram(entry.mermaid || '');
                    setHasGenerated(true);
                  }}
                  className="hover-lift w-full rounded-[18px] border border-border bg-white p-4 text-left"
                >
                  <p className="text-sm font-semibold text-ink">{entry.diagramType || 'Mermaid flowchart'}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted">{formatDateTime(entry.createdAt)}</p>
                  <p className="mt-2 truncate text-xs text-muted">{entry.mermaid || 'No Mermaid source saved.'}</p>
                </button>
              ))
            ) : (
              <EmptyState
                title="No saved diagrams yet"
                description="Generate a diagram from your current code and it will be stored here for reuse."
                compact
              />
            )}
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="panel-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="panel-title">Diagram Output</h2>
              <p className="mt-1 text-sm text-muted">Mermaid output rendered from your current code context.</p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => downloadText('diagram.svg', svg, 'image/svg+xml;charset=utf-8')}
                disabled={!svg}
                className="btn-secondary py-2.5"
              >
                <Download size={16} />
                Download SVG
              </button>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="btn-primary py-2.5"
              >
                <RefreshCw size={16} />
                Regenerate
              </button>
            </div>
          </div>

          <div className="mt-6 min-h-[520px] rounded-[22px] border border-border bg-white p-6">
            {loading ? (
              <SkeletonBlock className="h-[460px] w-full rounded-[20px]" />
            ) : svg ? (
              <div className="fade-in-up" dangerouslySetInnerHTML={{ __html: svg }} />
            ) : (
              <EmptyState
                title="No diagram rendered yet"
                description="Generate a Mermaid diagram from your editor content to render it here."
              />
            )}
          </div>
        </div>

        <div className="panel-card p-6">
          <h3 className="panel-title">Mermaid Source</h3>
          {displayDiagram ? (
            <div className="mt-4 rounded-[18px] border border-border bg-[#fcfcfb] px-4 py-4 font-mono text-xs leading-6 text-ink">
              <pre className="whitespace-pre-wrap">{displayDiagram}</pre>
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState
                title="No Mermaid source yet"
                description="Generate a diagram or open one from history to inspect the raw Mermaid definition."
                compact
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
