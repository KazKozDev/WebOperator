import type { AgentTask } from '@/lib/types';

const CAPTCHA_TITLES: Record<NonNullable<AgentTask['pauseReason']>['challengeType'] & string, string> = {
  cloudflare: 'Human verification',
  recaptcha: 'reCAPTCHA verification',
  hcaptcha: 'hCaptcha verification',
  image: 'Image CAPTCHA',
  slider: 'Slider puzzle',
  audio: 'Audio CAPTCHA',
  press_and_hold: 'Press & Hold verification',
  pow: 'Proof-of-Work challenge',
  unknown: 'Human verification / CAPTCHA',
};

export function ChallengeBanner({
  pauseReason,
  onShowTab,
  onResume,
}: {
  pauseReason: NonNullable<AgentTask['pauseReason']>;
  onShowTab: (tabId: number) => void;
  onResume: () => void;
}) {
  const title = CAPTCHA_TITLES[pauseReason.challengeType ?? 'unknown'];

  return (
    <div className="sticky-action-card challenge-card" role="region" aria-label={title}>
      <div className="sticky-card-head">
        <span className="sticky-card-badge">Action required</span>
        <span className="sticky-card-title">{title}</span>
      </div>

      <p className="sticky-card-body">
        {pauseReason.note || 'Complete the verification in the active tab; the task will resume automatically or click Resume below.'}
      </p>

      {(pauseReason.title || pauseReason.url) && (
        <div className="sticky-card-target" title={pauseReason.url}>
          <span className="sticky-card-target-title">{pauseReason.title || 'Challenge tab'}</span>
          {pauseReason.url && <span className="sticky-card-target-url">{pauseReason.url}</span>}
        </div>
      )}

      <div className="sticky-card-actions">
        {typeof pauseReason.tabId === 'number' && (
          <button
            type="button"
            className="action-btn ghost"
            onClick={() => onShowTab(pauseReason.tabId!)}
          >
            Show tab
          </button>
        )}
        <button
          type="button"
          className="action-btn primary"
          onClick={onResume}
        >
          Solved — Resume
        </button>
      </div>
    </div>
  );
}
