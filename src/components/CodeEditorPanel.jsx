import Editor from '@monaco-editor/react';

const editorOptions = {
  fontFamily: 'JetBrains Mono, Fira Code, monospace',
  fontSize: 13,
  minimap: { enabled: false },
  padding: { top: 16 },
  scrollBeyondLastLine: false,
  roundedSelection: true,
  automaticLayout: true,
};

export default function CodeEditorPanel({
  value,
  onChange,
  language = 'javascript',
  height = '380px',
  onMount,
  path,
}) {
  return (
    <div className="editor-shell">
      <Editor
        theme="vs-dark"
        language={language}
        value={value}
        onChange={(nextValue) => onChange(nextValue ?? '')}
        height={height}
        onMount={onMount}
        options={editorOptions}
        path={path}
      />
    </div>
  );
}
