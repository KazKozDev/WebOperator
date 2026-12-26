import type { AgentStep, AgentTask } from '@/lib/types';
import { formatTimings, latencyTarget } from '@/lib/benchmark';
import { Icon } from './Icon';
import { describeStepHeadline } from '../utils/tool-description';

function formatStepDuration(ms?: number): string | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatExtracted(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  return text.length > 2_000 ? `${text.slice(0, 2_000)}…` : text;
}

export function StepRow({
  step,
  profile,
  expanded,
  onToggle,
}: {
  step: AgentStep;
  profile: AgentTask['profile'];
  expanded: boolean;
  onToggle: () => void;
}) {
  const headline = describeStepHeadline(step);
  const badges: string[] = [];
  if (step.cached) badges.push('cache');
  if (step.usedVision) badges.push('vision');
  if (step.thought) badges.push('think');

  const lat = latencyTarget(step, profile);
  const durationLabel = formatStepDuration(step.timings?.totalMs ?? step.result?.durationMs);
  const toneClass = step.status === 'fail' ? 'error' : step.status === 'running' ? 'thinking' : 'action';

  return (
    <div className={expanded ? 'step-item expanded' : 'step-item'}>
      <button
        type="button"
        className={`step step-button ${toneClass}`}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <div className="step-main-row">
          <span className="step-index">#{step.index + 1}</span>
          <span className="step-headline">{headline}</span>
          <span className="step-trailing">
            {badges.map((b) => (
              <span key={b} className="step-tag">{b}</span>
            ))}
            {durationLabel && (
              <span className={`step-duration ${step.timings && lat.exceeds ? 'is-slow' : ''}`}>
                {durationLabel}
              </span>
            )}
            <Icon name="chevron-down" />
          </span>
        </div>

        {step.result?.error && <div className="step-inline-error">{step.result.error}</div>}
        {!step.result?.error && step.note && step.toolCall && (
          <div className="step-inline-note">{step.note}</div>
        )}
      </button>

      {expanded && <StepDetails step={step} latLabel={`${lat.label} ${lat.budgetMs}ms`} latExceeds={lat.exceeds} />}
    </div>
  );
}

function StepDetails({
  step,
  latLabel,
  latExceeds,
}: {
  step: AgentStep;
  latLabel: string;
  latExceeds: boolean;
}) {
  return (
    <div className="step-details">
      {step.timings && (
        <div className={`step-timing-line ${latExceeds ? 'is-slow' : 'is-fast'}`}>
          {formatTimings(step.timings)} · budget {latLabel}
        </div>
      )}

      {step.result?.extracted !== undefined && (
        <div className="detail-block">
          <strong>Extracted output</strong>
          <pre className="step-extracted">{formatExtracted(step.result.extracted)}</pre>
        </div>
      )}

      {step.screenshotDataUrl && (
        <div className="detail-block">
          <strong>Viewport capture</strong>
          <img src={step.screenshotDataUrl} alt="Viewport capture" className="step-screenshot" />
        </div>
      )}

      <DetailBlock title="Thinking" value={step.thinking} />
      <DetailBlock title="Tool call" value={step.toolCall} />
      <DetailBlock title="Result" value={step.result} />
      <CollapsibleDetailBlock title="Model prompt" value={step.prompt} />
      <CollapsibleDetailBlock title="Snapshot before" value={step.snapshot} />
      <CollapsibleDetailBlock title="Snapshot after" value={step.snapshotAfter} />
    </div>
  );
}

function DetailBlock({ title, value }: { title: string; value: unknown }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="detail-block">
      <strong>{title}</strong>
      <pre>{typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}

function CollapsibleDetailBlock({ title, value }: { title: string; value: unknown }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <details className="detail-collapse">
      <summary>{title}</summary>
      <pre>{typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}
