import { useEffect, useRef, useState } from 'react';

import type { AgentTask, PromptRefinementResult, TaskAttachment } from '@/lib/types';
import { sendToSW } from '@/lib/messaging';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { Icon } from './Icon';
import { PromptRefinementPreview } from './PromptRefinementPreview';

export function Composer({
  goal,
  setGoal,
  task,
  running,
  paused,
  isStarting,
  attachments,
  isAttaching,
  attachError,
  onAttach,
  onRemoveAttachment,
  onNewTask,
  onStart,
  onPauseToggle,
  onStop,
}: {
  goal: string;
  setGoal: (g: string) => void;
  task: AgentTask | null;
  running: boolean;
  paused: boolean;
  isStarting: boolean;
  attachments: TaskAttachment[];
  isAttaching: boolean;
  attachError: string | null;
  onAttach: (files: FileList | File[] | null) => void;
  onRemoveAttachment: (id: string) => void;
  onNewTask: () => void;
  onStart: (text?: string) => void;
  onPauseToggle: () => void;
  onStop: () => void;
}) {
  const canResetTask = Boolean(task && !isStarting && ['done', 'failed', 'stopped'].includes(task.status));
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [promptPreview, setPromptPreview] = useState<{ original: string; result: PromptRefinementResult } | null>(null);
  const [previousDraft, setPreviousDraft] = useState<{ original: string; refined: string } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const latestGoal = useRef(goal);
  const refinementId = useRef(0);

  useEffect(() => {
    latestGoal.current = goal;
  }, [goal]);

  useEffect(() => () => {
    refinementId.current += 1;
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 26), 132);
    el.style.height = `${nextHeight}px`;
  }, [goal]);

  const { isListening, toggleListening, error: voiceError } = useVoiceInput({
    onTranscript: (spokenText) => {
      setGoal(latestGoal.current ? `${latestGoal.current} ${spokenText}` : spokenText);
    },
  });

  async function improvePrompt() {
    if (isRefining || !goal.trim() || running) return;
    const original = goal;
    const id = ++refinementId.current;
    setIsRefining(true);
    setRefineError(null);
    setPromptPreview(null);
    try {
      const result = await sendToSW<PromptRefinementResult>({ kind: 'prompt:refine', draft: original });
      if (id !== refinementId.current) return;
      if (!result || typeof result.prompt !== 'string' || !Array.isArray(result.changes) || !Array.isArray(result.questions)) {
        throw new Error('Reload the extension to use the updated prompt assistant. Your original text was kept.');
      }
      if (latestGoal.current !== original) {
        setRefineError('The text changed while improving it. Your edits were kept.');
        return;
      }
      setPromptPreview({ original, result });
    } catch (error) {
      if (id === refinementId.current) setRefineError(error instanceof Error ? error.message : String(error));
    } finally {
      if (id === refinementId.current) setIsRefining(false);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    if (running || isAttaching) return;
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.length > 0) {
      e.preventDefault();
      onAttach(files);
    }
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    if (running || isAttaching) return;
    if (e.dataTransfer?.types.includes('Files')) {
      e.preventDefault();
      setIsDragOver(true);
    }
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    if (running || isAttaching) return;
    if (e.dataTransfer?.files?.length) {
      onAttach(e.dataTransfer.files);
    }
  }

  const activeRun = running || paused;

  return (
    <div className="input-area">
      {isRefining && (
        <div className="composer-status" role="status">
          <span className="composer-status-dot" />
          Improving task prompt…
        </div>
      )}
      {refineError && <div className="banner err composer-banner" role="alert">{refineError}</div>}
      {promptPreview && (
        <PromptRefinementPreview
          original={promptPreview.original}
          result={promptPreview.result}
          disabled={running || isRefining || goal !== promptPreview.original}
          onApply={(refined) => {
            if (running || isRefining || goal !== promptPreview.original) return;
            setPreviousDraft({ original: promptPreview.original, refined });
            setGoal(refined);
            setPromptPreview(null);
          }}
          onDiscard={() => setPromptPreview(null)}
        />
      )}
      {previousDraft && goal === previousDraft.refined && !isRefining && (
        <div className="prompt-review" role="status">
          <span>Review the improved task before starting.</span>
          <button
            type="button"
            className="text-btn"
            disabled={running}
            onClick={() => {
              setGoal(previousDraft.original);
              setPreviousDraft(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
      {voiceError && <div className="composer-inline-error" role="alert">{voiceError}</div>}
      {attachError && <div className="composer-inline-error" role="alert">{attachError}</div>}

      <div
        className={isDragOver ? 'input-row drag-over' : 'input-row'}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {attachments.length > 0 && (
          <div className="attachment-chips">
            {attachments.map((item) => (
              <span key={item.id} className="attachment-chip" title={`${item.name} (${item.id})`}>
                <Icon name="paperclip" />
                <span className="attachment-chip-name">{item.name}</span>
                <button
                  type="button"
                  className="attachment-chip-remove"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => onRemoveAttachment(item.id)}
                  disabled={running}
                >
                  <Icon name="x" />
                </button>
              </span>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          className="goal-input"
          placeholder={activeRun ? 'Agent is working on the active tab…' : 'Tell your browser what to do…'}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (!isRefining) onStart();
            }
          }}
          disabled={running}
        />

        <div className="composer-toolbar">
          <div className="composer-tools">
            {task && (
              <button
                type="button"
                className="voice-btn"
                title={canResetTask ? 'New task' : 'Stop current task before starting a new one'}
                aria-label="New task"
                disabled={!canResetTask}
                onClick={() => {
                  onNewTask();
                  textareaRef.current?.focus();
                }}
              >
                <Icon name="plus" />
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                onAttach(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="voice-btn attach-btn"
              title="Attach file (or paste / drop into box)"
              aria-label="Attach file"
              onClick={() => fileInputRef.current?.click()}
              disabled={running || isAttaching}
            >
              <Icon name="paperclip" />
            </button>
            <button
              type="button"
              className={isRefining ? 'voice-btn refining' : 'voice-btn'}
              title="Improve task using the selected model; review before starting"
              aria-label="Improve task prompt"
              aria-busy={isRefining}
              onClick={() => void improvePrompt()}
              disabled={running || isRefining || !goal.trim()}
            >
              <Icon name="sparkles" />
            </button>
            <button
              type="button"
              className={isListening ? 'voice-btn recording' : 'voice-btn'}
              title={isListening ? 'Listening... click to stop' : 'Voice input (dictate task)'}
              aria-label="Voice input"
              onClick={toggleListening}
              disabled={running}
            >
              <Icon name="mic" />
            </button>
          </div>

          <div className="composer-submit-group">
            {activeRun && task && (
              <button
                type="button"
                className={paused ? 'run-control-pill resume' : 'run-control-pill'}
                onClick={onPauseToggle}
                title={paused ? 'Resume agent' : 'Pause agent'}
              >
                <Icon name={paused ? 'play' : 'pause'} />
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
            )}

            <button
              type="button"
              className={activeRun ? 'send-btn stop' : 'send-btn'}
              title={activeRun ? 'Stop' : 'Start (Enter)'}
              aria-label={activeRun ? 'Stop' : 'Start'}
              onClick={() => (activeRun ? onStop() : onStart())}
              disabled={isStarting || isRefining || (!activeRun && !goal.trim())}
            >
              <Icon name={activeRun ? 'stop' : 'send'} />
            </button>
          </div>
        </div>
      </div>
      <div className="composer-disclaimer">WebOperator can make mistakes. Double-check critical actions.</div>
    </div>
  );
}
