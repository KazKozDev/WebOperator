import type { AgentTask } from '@/lib/types';
import { describeToolCall } from '../utils/tool-description';

export function ConfirmBox({ task, onDecide }: { task: AgentTask; onDecide: (allow: boolean) => void }) {
  const step = task.steps[task.steps.length - 1];
  const call = step?.toolCall;
  const summary = describeToolCall(call);

  return (
    <div className="sticky-action-card confirm-box" role="alertdialog" aria-label="Confirmation required">
      <div className="sticky-card-head">
        <span className="sticky-card-badge">Confirmation required</span>
      </div>
      <div className="confirm-summary">{summary}</div>
      {call && (
        <details className="confirm-details">
          <summary>Technical details</summary>
          <code>{call.name} {JSON.stringify(call.arguments)}</code>
        </details>
      )}
      <div className="sticky-card-actions">
        <button type="button" className="action-btn danger" onClick={() => onDecide(false)}>Cancel</button>
        <button type="button" className="action-btn primary" onClick={() => onDecide(true)}>Allow action</button>
      </div>
    </div>
  );
}
