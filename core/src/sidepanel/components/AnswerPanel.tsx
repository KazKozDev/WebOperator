import { progress } from '@/lib/collection';
import { useState } from 'react';
import type { AgentTask } from '@/lib/types';
import { renderMarkdown } from '../utils/markdown';
import { describeStepHeadline } from '../utils/tool-description';

function pendingStatusCopy(task: AgentTask): string {
  if (task.status === 'planning' || task.steps.length === 0) {
    return 'Planning execution steps…';
  }
  const latest = task.steps[task.steps.length - 1];
  if (latest) {
    return `Step ${latest.index + 1} · ${describeStepHeadline(latest)}`;
  }
  return 'Working on the active tab…';
}

export function AnswerPanel({
  answer,
  task,
  isConfirmationCheckpoint,
  onResumeCheckpoint,
  onExport,
}: {
  answer: string | null;
  task: AgentTask;
  isConfirmationCheckpoint: (task: AgentTask | null) => boolean;
  onResumeCheckpoint?: (taskId: string) => void;
  onExport?: () => void | Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const [exportState, setExportState] = useState<'idle' | 'exporting' | 'done' | 'error'>('idle');
  const isStopped = task.status === 'stopped';
  const isFinished = task.status === 'done' || task.status === 'failed' || isStopped;
  const isFailed = task.status === 'failed';
  const needsConfirmation = isConfirmationCheckpoint(task);
  const tone = needsConfirmation ? 'confirm' : isFailed ? 'failure' : task.status === 'done' ? 'success' : 'pending';
  const fallback = isFailed
    ? (task.error ? `Error: ${task.error}` : 'Task stopped before producing a final answer.')
    : isStopped
      ? 'Stopped. Summarizing what was collected…'
      : pendingStatusCopy(task);

  const textToCopy = answer ?? (isFailed ? fallback : '');

  const copyAnswer = async () => {
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const exportPdf = async () => {
    if (!onExport || exportState === 'exporting') return;
    setExportState('exporting');
    try {
      await onExport();
      setExportState('done');
      setTimeout(() => setExportState('idle'), 2000);
    } catch (error) {
      console.error('PDF export failed', error);
      setExportState('error');
      setTimeout(() => setExportState('idle'), 3000);
    }
  };

  return (
    <section className={`answer-panel ${tone}`}>
      <div className="answer-header">
        <div className="answer-label">
          {needsConfirmation
            ? 'Needs confirmation'
            : isStopped
              ? 'Stopped — partial result'
              : isFinished
                ? (isFailed ? 'Stopped with issue' : 'Answer')
                : task.status === 'paused'
                  ? 'Paused'
                  : 'In progress'}
        </div>
        <div className="answer-header-actions">
          {textToCopy && (
            <button
              type="button"
              className="answer-action-btn"
              onClick={copyAnswer}
              title="Copy answer"
            >
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          )}
          {onExport && isFinished && (
            <button
              type="button"
              className="answer-action-btn"
              onClick={exportPdf}
              title="Save task report as PDF"
              disabled={exportState === 'exporting'}
            >
              {exportState === 'exporting' ? 'Saving…' : exportState === 'done' ? '✓ Saved' : exportState === 'error' ? 'Failed' : 'PDF'}
            </button>
          )}
        </div>
      </div>

      <div className="answer-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(answer ?? fallback) }} />

      {task.collection && (
        <details className="collection-collapse" open={task.collection.rows.length > 0}>
          <summary className="collection-summary">
            <span className="collection-title">Collected data</span>
            <span className="collection-meta">{progress(task.collection).split('\n')[0]}</span>
          </summary>
          <div className="collection-body">
            <pre className="collection-progress">{progress(task.collection)}</pre>
            {task.collection.rows.length > 0 && (
              <ol className="collection-rows">
                {task.collection.rows.map((row, idx) => (
                  <li key={row.key}>
                    <span className="collection-row-idx">{idx + 1}.</span>
                    <span>{row.text}</span>
                  </li>
                ))}
              </ol>
            )}
            {task.collection.documents.map((doc) => (
              <pre className="collection-doc" key={doc.source}>{doc.text}</pre>
            ))}
          </div>
        </details>
      )}

      {(isFailed || isStopped) && onResumeCheckpoint && (
        <div className="answer-actions">
          <button
            type="button"
            className="action-btn ghost"
            onClick={() => onResumeCheckpoint(task.id)}
            title="Resume from last successful step"
          >
            ↻ Resume from step
          </button>
        </div>
      )}
    </section>
  );
}
