import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Copy, Download, FileText, Layers3 } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import SkeletonBlock from '../components/SkeletonBlock';
import StatusBanner from '../components/StatusBanner';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '../hooks/useAuth';
import { generateReadme } from '../lib/ai';
import {
  ensureUsageEvent,
  queryBuilders,
  saveDocumentOutput,
  saveSession,
  subscribeToCollection,
} from '../lib/firestore';
import {
  copyText,
  downloadText,
  getErrorMessage,
  normalizeMarkdown,
  runBestEffort,
} from '../lib/utils';

const stackOptions = ['React', 'Vite', 'Firebase', 'Node.js', 'Tailwind CSS', 'Monaco', 'Gemini'];

export default function Documentation() {
  const { workspace } = useWorkspace();
  const { user } = useAuth();
  const [projectName, setProjectName] = useState('Algoassists');
  const [description, setDescription] = useState(
    'A premium AI-assisted workspace for code reviews, fix suggestions, explainers, documentation, and polished GitHub handoff.',
  );
  const [techStack, setTechStack] = useState(['React', 'Firebase', 'Tailwind CSS', 'Gemini']);
  const [markdown, setMarkdown] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!user?.uid) {
      return undefined;
    }

    const unsubscribe = subscribeToCollection(
      'documents',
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

  const previewMarkdown = markdown ? normalizeMarkdown(markdown) : '';
  const displayHistory = history;
  const showingPreview = !markdown;
  const previewSections = useMemo(
    () => (previewMarkdown ? previewMarkdown.split(/^##\s+/gm).filter(Boolean).length : 0),
    [previewMarkdown],
  );

  const toggleStack = (item) => {
    setTechStack((current) =>
      current.includes(item) ? current.filter((stack) => stack !== item) : [...current, item],
    );
  };

  const handleGenerate = async () => {
    if (!user?.uid) {
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const response = await generateReadme({
        projectName,
        techStack,
        description,
        codeContext: workspace.combinedCode,
      });

      const nextMarkdown = normalizeMarkdown(response.data.markdown);
      setMarkdown(nextMarkdown);

      await runBestEffort([
        () => saveDocumentOutput({
          userId: user.uid,
          projectName,
          techStack,
          description,
          markdown: nextMarkdown,
        }),
        () => saveSession({
          userId: user.uid,
          type: 'documentation',
          title: `README • ${projectName}`,
          language: workspace.language,
          input: { projectName, techStack, description, codeContext: workspace.combinedCode },
          output: nextMarkdown,
        }),
        () => ensureUsageEvent(user.uid, 'generateReadme', 1, { projectName }),
      ]);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Unable to generate a README right now.'));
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
              <FileText size={20} />
            </div>
            <div>
              <h2 className="panel-title">Documentation Generator</h2>
              <p className="mt-1 text-sm text-muted">Turn imported source and product notes into a README that already looks presentation-ready.</p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <label className="block">
              <span className="field-label">Project Name</span>
              <input
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                className="input-surface"
              />
            </label>

            <div>
              <span className="field-label">Tech Stack</span>
              <div className="flex flex-wrap gap-2">
                {stackOptions.map((item) => {
                  const selected = techStack.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleStack(item)}
                      className={selected ? 'pill-badge' : 'subtle-chip'}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="field-label">Description</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={6}
                className="input-surface"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-[18px] border border-border bg-white px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Imported Files</p>
                <p className="mt-2 text-2xl font-bold tracking-[-0.05em] text-ink">{workspace.importedFileCount || 0}</p>
              </div>
              <div className="rounded-[18px] border border-border bg-white px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Selected Tools</p>
                <p className="mt-2 text-2xl font-bold tracking-[-0.05em] text-ink">{techStack.length}</p>
              </div>
              <div className="rounded-[18px] border border-border bg-white px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Preview Sections</p>
                <p className="mt-2 text-2xl font-bold tracking-[-0.05em] text-ink">{previewSections}</p>
              </div>
            </div>

            {errorMessage ? (
              <StatusBanner
                tone="error"
                title="README generation hit an error"
                description={`${errorMessage} The latest document remains visible here so you can keep reviewing the output while the request is checked.`}
              />
            ) : null}

            {showingPreview ? (
              <StatusBanner
                tone="info"
                title="README generation is ready"
                description="Generate a README from the current workspace and it will be saved here for reuse."
              />
            ) : null}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading ? 'Generating README...' : 'Generate README'}
            </button>
          </div>
        </div>

        <div className="panel-card p-6">
          <div className="flex items-center gap-3">
            <Layers3 size={18} className="text-accent" />
            <h3 className="panel-title">Saved Documents</h3>
          </div>
          <div className="mt-5 space-y-3">
            {displayHistory.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setMarkdown(entry.markdown || '')}
                className="hover-lift w-full rounded-[18px] border border-border bg-white p-4 text-left"
              >
              <p className="text-sm font-semibold text-ink">{entry.projectName}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.18em] text-muted">{entry.techStack?.join(' • ')}</p>
            </button>
          ))}
          {!displayHistory.length ? (
            <EmptyState
              title="No saved documents yet"
              description="Generate a README once and the saved document history for this account will appear here."
              compact
            />
          ) : null}
        </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="panel-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="panel-title">Preview</h2>
              <p className="mt-1 text-sm text-muted">Rendered markdown from the latest README in this workspace.</p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => copyText(previewMarkdown)}
                disabled={!previewMarkdown}
                className="btn-secondary py-2.5"
              >
                <Copy size={16} />
                Copy Markdown
              </button>
              <button
                type="button"
                onClick={() => downloadText(`${projectName || 'README'}.md`, previewMarkdown)}
                disabled={!previewMarkdown}
                className="btn-primary py-2.5"
              >
                <Download size={16} />
                Download .md
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-[22px] border border-border bg-white p-6">
            {loading ? (
              <div className="space-y-4">
                <SkeletonBlock className="h-8 w-2/5 rounded-[14px]" />
                <SkeletonBlock className="h-4 w-full" />
                <SkeletonBlock className="h-4 w-5/6" />
                <SkeletonBlock className="h-4 w-4/6" />
                <SkeletonBlock className="mt-6 h-6 w-40 rounded-[12px]" />
                <SkeletonBlock className="h-4 w-full" />
                <SkeletonBlock className="h-4 w-5/6" />
              </div>
            ) : previewMarkdown ? (
              <div className="prose prose-sm max-w-none text-[#555555]">
                <ReactMarkdown>{previewMarkdown}</ReactMarkdown>
              </div>
            ) : (
              <EmptyState
                title="No README generated yet"
                description="Generate a README to render it here, then copy or download the markdown."
              />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
