import { useCallback, useEffect, useState } from 'react';

import type { AgentStep, AgentTask, CredentialSummary, CustomSkillDefinition, ScheduledTask, ScheduleRepeat, Settings, SWEvent, TaskAttachment } from '@/lib/types';

import { DEFAULT_SETTINGS } from '@/lib/types';
import { sendToSW } from '@/lib/messaging';
import { loadConversation } from '@/lib/conversation';
import { stageAttachment } from '@/lib/attachment-staging';
import { ping } from '@/lib/ollama-client';
import { downloadPdf } from '@/lib/export';
import { BUILT_IN_SKILLS, getSkill, SKILL_META, type ClassifiedSkill } from '@/lib/skills';
import { useAgentPort } from './hooks/useAgentPort';
import { Icon } from './components/Icon';
import { HeaderBar, ollamaModelName, type View } from './components/HeaderBar';
import { Composer } from './components/Composer';
import { PlanPanel } from './components/PlanPanel';
import { AnswerPanel } from './components/AnswerPanel';
import { ConfirmBox } from './components/ConfirmBox';
import { ChallengeBanner } from './components/ChallengeBanner';
import { StepRow } from './components/StepRow';
import { SecretInput, SelectField, SettingsPanel } from './components/SettingsPanel';

const logoUrl = chrome.runtime.getURL('public/icons/icon48.png');

export function App() {
  const [view, setView] = useState<View>('task');
  const [goal, setGoal] = useState('');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [task, setTask] = useState<AgentTask | null>(null);
  const [ollamaStatus, setOllamaStatus] = useState<{ ok: boolean; models: string[]; error?: string } | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [detectedSkills, setDetectedSkills] = useState<ClassifiedSkill[]>([]);
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [isAttaching, setIsAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);


  useEffect(() => {
    sendToSW<Settings>({ kind: 'settings:get' }).then(setSettings).catch(console.error);
  }, []);

  useEffect(() => {
    if (settings.provider !== 'ollama' || !settings.ollamaUrl) {
      setOllamaStatus(null);
      return;
    }
    const ctrl = new AbortController();
    ping(settings.ollamaUrl, ctrl.signal)
      .then(setOllamaStatus)
      .catch((err) => setOllamaStatus({ ok: false, models: [], error: err instanceof Error ? err.message : String(err) }));
    return () => ctrl.abort();
  }, [settings.ollamaUrl, settings.provider]);

  const handleEvent = useCallback((evt: SWEvent) => {
    if (evt.kind === 'task:update') {
      setTask({ ...evt.task });
      if (evt.task.status === 'running') {
        setView('task');
      }
    }
    if (evt.kind === 'task:step') setTask((t) => t && t.id === evt.taskId ? { ...t, steps: upsertStep(t.steps, evt.step) } : t);
    if (evt.kind === 'skills:detected') setDetectedSkills(evt.skills as ClassifiedSkill[]);
  }, []);


  useAgentPort(handleEvent);

  useEffect(() => {
    const handler = (msg: unknown) => {
      if (!msg || typeof msg !== 'object' || !('kind' in msg)) return;
      handleEvent(msg as SWEvent);
    };
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener(handler);
      return () => {
        chrome.runtime.onMessage.removeListener(handler);
      };
    }
    return undefined;
  }, [handleEvent]);




  async function start(text?: string) {
    const goalToRun = (text ?? goal).trim();
    if (!goalToRun || isStarting || (task && !['done', 'failed', 'stopped'].includes(task.status))) return;
    setStartError(null);
    setIsStarting(true);
    setDetectedSkills([]);
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (!tab?.id) throw new Error('No active tab');
      if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('chrome-extension://')) {
        throw new Error('Chrome does not allow the agent to run on system pages. Open a regular site and try again.');
      }
      await requestTabAccess(tab.url);
      const started = await sendToSW<AgentTask>({
        kind: 'task:start',
        goal: goalToRun,
        tabId: tab.id,
        ...(task ? { parentTaskId: task.id } : {}),
        ...(attachments.length ? { attachments } : {}),
      });
      setTask(started);
      setGoal('');
      setAttachments([]);
      setView('task');
    } catch (err) {
      setStartError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsStarting(false);
    }
  }

  /** Copies picked files to disk so the agent can hand their paths to a page's file input. */
  async function addAttachments(files: FileList | File[] | null) {
    if (!files?.length) return;
    setAttachError(null);
    setIsAttaching(true);
    try {
      let staged = attachments;
      for (const file of Array.from(files)) {
        const item = await stageAttachment(file, new Set(staged.map((a) => a.id)));
        staged = [...staged, item];
        setAttachments(staged);
      }
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAttaching(false);
    }
  }

  async function resumeCheckpoint(id?: string) {
    const targetId = id ?? task?.id;
    if (!targetId) return;
    setStartError(null);
    setIsStarting(true);
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab?.url) await requestTabAccess(tab.url);
      const resumed = await sendToSW<AgentTask>({ kind: 'task:resume_checkpoint', id: targetId });
      setTask(resumed);
      setView('task');
    } catch (err) {
      setStartError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsStarting(false);
    }
  }

  async function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
    const next = await sendToSW<Settings>({ kind: 'settings:update', patch: { [key]: value } as Partial<Settings> });
    setSettings(next);
  }


  const running = isStarting || task?.status === 'running' || task?.status === 'planning';
  const paused = task?.status === 'paused';
  const needsConfirmation = isConfirmationCheckpoint(task);
  const statusTone = startError || (task?.status === 'failed' && !needsConfirmation) ? 'error' : paused || task?.status === 'stopped' ? 'paused' : running ? 'running' : '';
  const canResetTask = Boolean(task && !isStarting && ['done', 'failed', 'stopped'].includes(task.status));

  function resetTask() {
    setTask(null);
    setGoal('');
    setAttachments([]);
    setDetectedSkills([]);
    setStartError(null);
  }

  return (
    <div className="app">
      <HeaderBar
        logoUrl={logoUrl}
        statusTone={statusTone}
        view={view}
        setView={setView}
        settings={settings}
        updateSetting={updateSetting}
        ollamaModels={ollamaStatus?.ok ? ollamaStatus.models : undefined}
        hasTask={Boolean(task)}
        canResetTask={canResetTask}
        onNewTask={resetTask}
      />

      {settings.provider === 'ollama' && ollamaStatus && !ollamaStatus.ok && (
        <div className="banner err">
          Ollama unavailable ({ollamaStatus.error}). Run: <code>ollama serve</code> and <code>ollama pull {ollamaModelName(settings)}</code>.
        </div>
      )}
      {settings.provider === 'ollama' && ollamaStatus?.ok && !ollamaStatus.models.some((m) => m.startsWith(ollamaModelName(settings).split(':')[0])) && (
        <div className="banner warn">
          Model {ollamaModelName(settings)} is not installed. <code>ollama pull {ollamaModelName(settings)}</code>
        </div>
      )}
      {startError && (
        <div className="banner err">
          Failed to start: {startError}
        </div>
      )}

      {view === 'task' ? (
        <TaskView goal={goal} setGoal={setGoal} task={task} start={start} isStarting={isStarting} detectedSkills={detectedSkills} onResumeCheckpoint={resumeCheckpoint} attachments={attachments} isAttaching={isAttaching} attachError={attachError} onAttach={addAttachments} onRemoveAttachment={(id) => setAttachments((list) => list.filter((a) => a.id !== id))} />
      ) : view === 'history' ? (
        <HistoryView
          onReplay={(g) => { setGoal(g); void start(g); }}
          onOpen={(t) => { setTask(t); setView('task'); }}
          onResumeCheckpoint={resumeCheckpoint}
          onDeleted={(id) => {
            if (!id || task?.id === id) setTask(null);
          }}
        />
      ) : view === 'schedule' ? (
        <ScheduleView onOpenTask={(t) => { setTask(t); setView('task'); }} />
      ) : view === 'skills' ? (
        <SkillsView settings={settings} updateSetting={updateSetting} />
      ) : view === 'vault' ? (
        <VaultView />
      ) : (
        <SettingsPanel settings={settings} updateSetting={updateSetting} />
      )}

    </div>
  );

}

function ScheduleView({ onOpenTask }: { onOpenTask: (task: AgentTask) => void }) {
  const [items, setItems] = useState<ScheduledTask[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startUrl, setStartUrl] = useState('');
  const [repeat, setRepeat] = useState<ScheduleRepeat>('once');
  const [runAt, setRunAt] = useState(toDatetimeLocal(Date.now() + 10 * 60 * 1000));
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    void refreshSchedules();
    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
        const url = tabs[0]?.url;
        if (url && /^https?:/.test(url)) setStartUrl(url);
      }).catch(() => {});
    }
  }, []);

  async function refreshSchedules() {
    const list = await sendToSW<ScheduledTask[]>({ kind: 'schedule:list' });
    setItems(list);
  }

  async function saveSchedule() {
    setMessage(null);
    try {
      const nextRunAt = new Date(runAt).getTime();
      if (!name.trim()) throw new Error('Name is required');
      if (!goal.trim()) throw new Error('Goal is required');
      if (!startUrl.trim()) throw new Error('Start URL is required');
      if (!Number.isFinite(nextRunAt)) throw new Error('Run time is invalid');
      const list = await sendToSW<ScheduledTask[]>({
        kind: 'schedule:set',
        entry: {
          name: name.trim(),
          goal: goal.trim(),
          startUrl: startUrl.trim(),
          repeat,
          enabled: true,
          nextRunAt,
          lastStatus: 'enabled',
        },
      });
      setItems(list);
      setName('');
      setGoal('');
      setRunAt(toDatetimeLocal(Date.now() + 10 * 60 * 1000));
      setIsCreating(false);
      setMessage('Scheduled task saved.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  async function toggleSchedule(item: ScheduledTask) {
    setBusyId(item.id);
    try {
      const list = await sendToSW<ScheduledTask[]>({ kind: 'schedule:toggle', id: item.id, enabled: !item.enabled });
      setItems(list);
    } finally {
      setBusyId(null);
    }
  }

  async function runNow(id: string) {
    setBusyId(id);
    try {
      const list = await sendToSW<ScheduledTask[]>({ kind: 'schedule:run', id });
      setItems(list);
      window.setTimeout(() => { refreshSchedules().catch(console.error); }, 750);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    try {
      const list = await sendToSW<ScheduledTask[]>({ kind: 'schedule:delete', id });
      setItems(list);
    } finally {
      setBusyId(null);
    }
  }

  async function openLastTask(id?: string) {
    if (!id) return;
    const full = await sendToSW<AgentTask | null>({ kind: 'task:get', id });
    if (full) onOpenTask(full);
  }

  return (
    <section className="view active page-view schedule-view">
      <div className="page-note">Schedule tasks to run at a specific time or on a recurring interval.</div>

      <div className="section-header-row">
        <button
          type="button"
          className={isCreating ? 'section-toggle top open' : 'section-toggle top'}
          aria-expanded={isCreating}
          onClick={() => { setIsCreating((prev) => !prev); setMessage(null); }}
        >
          <span className="section-title">New scheduled task</span>
          <span className="section-toggle-count">{items.length}</span>
        </button>
        {items.length > 0 && (
          <button type="button" className="text-btn" onClick={() => void refreshSchedules()}>
            Refresh
          </button>
        )}
      </div>

      {isCreating && (
        <div className="ui-form schedule-form">
          <label>
            Task name
            <input value={name} placeholder="e.g. Morning Hacker News digest" onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Start URL
            <input value={startUrl} placeholder="https://news.ycombinator.com" onChange={(e) => setStartUrl(e.target.value)} />
          </label>
          <label>
            First run
            <input type="datetime-local" value={runAt} onChange={(e) => setRunAt(e.target.value)} />
          </label>
          <SelectField
            value={repeat}
            onChange={(value) => setRepeat(value as ScheduleRepeat)}
            options={[
              { value: 'once', label: 'Repeat: Once' },
              { value: 'hourly', label: 'Repeat: Hourly' },
              { value: 'daily', label: 'Repeat: Daily' },
              { value: 'weekly', label: 'Repeat: Weekly' },
            ]}
          />
          <label>
            Goal
            <textarea value={goal} placeholder="Describe what the agent should collect or do" onChange={(e) => setGoal(e.target.value)} style={{ minHeight: '72px' }} />
          </label>

          <div className="form-submit-row">
            <button type="button" className="action-btn ghost" onClick={() => setIsCreating(false)}>Cancel</button>
            <button type="button" className="action-btn primary" onClick={() => void saveSchedule()}>Save schedule</button>
          </div>
        </div>
      )}

      {message && <div className="settings-note">{message}</div>}

      <div className="ui-list schedule-list">
        {items.length === 0 ? (
          <div className="page-empty">No scheduled tasks yet. Click &ldquo;New scheduled task&rdquo; above to create one.</div>
        ) : items.map((item) => (
          <div key={item.id} className="ui-list-item history-item">
            <div className="item-head step-head">
              <span className="item-meta step-detail">{item.lastStatus ?? (item.enabled ? 'enabled' : 'paused')}</span>
              <span className="status-pill">{item.enabled ? item.repeat : 'paused'}</span>
            </div>

            <div className="item-title history-goal">{item.name}</div>
            <div className="item-meta step-detail">{item.goal}</div>
            <div className="item-meta step-detail">{item.startUrl}</div>
            <div className="item-meta step-detail">Next: {new Date(item.nextRunAt).toLocaleString()}</div>
            {item.lastRunAt && <div className="item-meta step-detail">Last: {new Date(item.lastRunAt).toLocaleString()}</div>}
            {item.lastError && <div className="item-meta step-detail is-slow">{item.lastError}</div>}
            <div className="action-row controls">
              <button className="secondary" disabled={busyId === item.id} onClick={() => void toggleSchedule(item)}>{item.enabled ? 'Pause' : 'Enable'}</button>
              <button className="secondary" disabled={busyId === item.id} onClick={() => void runNow(item.id)}>Run now</button>
              <button className="secondary" disabled={!item.lastTaskId} onClick={() => void openLastTask(item.lastTaskId)}>Open last</button>
              <button className="danger" disabled={busyId === item.id} onClick={() => void remove(item.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

async function requestTabAccess(url?: string): Promise<void> {

  if (!url) throw new Error('The active tab has no URL');
  const parsed = new URL(url);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Chrome does not allow the agent to operate on URLs of type ${parsed.protocol}`);
  }

  const origin = `${parsed.origin}/*`;
  const hasAccess = await chrome.permissions.contains({ origins: [origin] });
  if (hasAccess) return;

  const granted = await chrome.permissions.request({ origins: [origin] });
  if (!granted) {
    throw new Error(`Access to ${parsed.origin} is required to read the page and perform actions.`);
  }
}

function TaskView({ goal, setGoal, task, start, isStarting, detectedSkills, onResumeCheckpoint, attachments, isAttaching, attachError, onAttach, onRemoveAttachment }: {
  goal: string;
  setGoal: (g: string) => void;
  task: AgentTask | null;
  start: (text?: string) => void;
  isStarting: boolean;
  detectedSkills: ClassifiedSkill[];
  onResumeCheckpoint?: (id: string) => void;
  attachments: TaskAttachment[];
  isAttaching: boolean;
  attachError: string | null;
  onAttach: (files: FileList | File[] | null) => void;
  onRemoveAttachment: (id: string) => void;
}) {
  const [previousTurns, setPreviousTurns] = useState<AgentTask[]>([]);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [traceOpen, setTraceOpen] = useState(true);
  const [planOpen, setPlanOpen] = useState(true);

  const running = isStarting || task?.status === 'running' || task?.status === 'planning';
  const paused = task?.status === 'paused';
  const awaitingConfirm = task?.status === 'awaiting_confirm';
  const finalAnswer = getTaskAnswer(task);
  const taskId = task?.id;
  const taskStatus = task?.status;

  useEffect(() => {
    let cancelled = false;
    setPreviousTurns([]);
    void loadConversation(task?.parentTaskId, (id) => sendToSW<AgentTask | null>({ kind: 'task:get', id }))
      .then((turns) => { if (!cancelled) setPreviousTurns(turns); })
      .catch(console.error);
    return () => { cancelled = true; };
  }, [task?.parentTaskId]);


  useEffect(() => {
    if (!taskStatus) {
      setTraceOpen(true);
      setPlanOpen(true);
      return;
    }
    setTraceOpen(taskStatus === 'running' || taskStatus === 'planning' || taskStatus === 'awaiting_confirm');
    setPlanOpen(!(finalAnswer && (taskStatus === 'done' || taskStatus === 'failed' || taskStatus === 'stopped')));
  }, [finalAnswer, taskId, taskStatus]);

  return (
    <section className="view active task-view">
      <div className="task-scroll">
        {previousTurns.map((turn) => (
          <div key={turn.id} className="conversation-turn">
            <UserGoalCard goal={turn.goal} attachments={turn.attachments} />
            <AnswerPanel answer={getTaskAnswer(turn)} task={turn} isConfirmationCheckpoint={isConfirmationCheckpoint} onExport={() => downloadPdf(turn)} />
          </div>
        ))}

        {!task ? (
          <div className="empty-state">
            <div className="empty-intro">Describe a goal in plain language and the agent will drive the active tab to reach it. Try one of these to start:</div>
            <div className="prompt-cloud">
              <div className="prompt-chip-wrap">
                <button className="prompt-chip" onClick={() => setGoal('Open the current page and briefly summarize the key points')}>
                  <Icon name="file-text" />
                  <span className="prompt-chip-text">Summarize the current page</span>
                  <Icon name="arrow-up-right" />
                </button>
                <button className="prompt-chip" onClick={() => setGoal('Scroll through the page and take a screenshot of what you see')}>
                  <Icon name="camera" />
                  <span className="prompt-chip-text">Scroll and screenshot the page</span>
                  <Icon name="arrow-up-right" />
                </button>
                <button className="prompt-chip" onClick={() => setGoal('Compare information across the currently open tabs')}>
                  <Icon name="layers" />
                  <span className="prompt-chip-text">Compare info across tabs</span>
                  <Icon name="arrow-up-right" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="conversation-turn current-turn">
            <UserGoalCard goal={task.goal} attachments={task.attachments} />

            <AnswerPanel answer={finalAnswer} task={task} isConfirmationCheckpoint={isConfirmationCheckpoint} onResumeCheckpoint={onResumeCheckpoint} onExport={() => downloadPdf(task)} />
            <PlanPanel task={task} open={planOpen} onToggle={setPlanOpen} />

            {detectedSkills.length > 0 && (
              <div className="detected-skills">
                <span className="detected-skills-label">Skills</span>
                {detectedSkills.map((ds) => {
                  const skill = getSkill(ds.id);
                  const meta = SKILL_META[ds.id];
                  return (
                    <span key={ds.id} className={`skill-chip skill-chip--${skill?.risk ?? 'safe'}`} title={skill?.name ?? ds.id}>
                      <span className="chip-label">{meta?.abbr ?? ds.id}</span>
                    </span>
                  );
                })}
              </div>
            )}

            {task.steps.length > 0 && (
              <details className="trace-collapse" open={traceOpen} onToggle={(e) => setTraceOpen(e.currentTarget.open)}>
                <summary>
                  <span className="trace-title">Reasoning chain</span>
                  <span className="trace-meta">{task.steps.length} {task.steps.length === 1 ? 'step' : 'steps'}</span>
                </summary>
                <div className="steps-container">
                  {task.steps.map((s) => <StepRow key={s.id} step={s} profile={task.profile} expanded={s.id === selectedStepId} onToggle={() => setSelectedStepId((id) => (id === s.id ? null : s.id))} />)}
                </div>
              </details>
            )}
          </div>
        )}
      </div>

      {awaitingConfirm && task && (
        <ConfirmBox task={task} onDecide={(allow) => sendToSW({ kind: 'task:confirm', id: task.id, allow })} />
      )}

      {task?.pauseReason?.kind === 'bot_challenge' && (
        <ChallengeBanner
          pauseReason={task.pauseReason}
          onShowTab={(tabId) => {
            if (typeof chrome !== 'undefined' && chrome.tabs?.update) {
              void chrome.tabs.update(tabId, { active: true });
            }
          }}
          onResume={() => void sendToSW({ kind: 'task:resume', id: task.id })}
        />
      )}

      <Composer
        goal={goal}
        setGoal={setGoal}
        task={task}
        running={running}
        paused={paused}
        isStarting={isStarting}
        attachments={attachments}
        isAttaching={isAttaching}
        attachError={attachError}
        onAttach={onAttach}
        onRemoveAttachment={onRemoveAttachment}
        onStart={(text) => void start(text)}
        onPauseToggle={() => {
          if (task) void sendToSW({ kind: paused ? 'task:resume' : 'task:pause', id: task.id });
        }}
        onStop={() => {
          if (task) void sendToSW({ kind: 'task:stop', id: task.id });
        }}
      />
    </section>
  );
}

interface TaskDayGroup {
  key: string;
  label: string;
  isToday: boolean;
  tasks: AgentTask[];
}

function groupTasksByDay(tasks: AgentTask[]): TaskDayGroup[] {
  const groups = new Map<string, TaskDayGroup>();
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const yesterday = new Date(now.getTime() - 86400000);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  for (const task of tasks) {
    const d = new Date(task.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const formattedDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    let label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    let isToday = false;
    if (key === todayKey) {
      label = `Today, ${formattedDate}`;
      isToday = true;
    } else if (key === yesterdayKey) {
      label = `Yesterday, ${formattedDate}`;
    }


    if (!groups.has(key)) {
      groups.set(key, { key, label, isToday, tasks: [] });
    }
    groups.get(key)!.tasks.push(task);
  }
  return Array.from(groups.values());
}


function HistoryView({
  onReplay,
  onOpen,
  onResumeCheckpoint,
  onDeleted,
}: {
  onReplay: (goal: string) => void;
  onOpen: (t: AgentTask) => void;
  onResumeCheckpoint?: (id: string) => void;
  onDeleted?: (id?: string) => void;
}) {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    sendToSW<AgentTask[]>({ kind: 'task:list' }).then((list) => {
      setTasks(list);
      setLoading(false);
    });
  }, []);

  async function openTask(id: string) {
    const full = await sendToSW<AgentTask | null>({ kind: 'task:get', id });
    if (full) onOpen(full);
  }

  async function exportTask(id: string) {
    const full = await sendToSW<AgentTask | null>({ kind: 'task:get', id });
    if (full) await downloadPdf(full);
  }

  async function removeTask(id: string) {
    const next = await sendToSW<AgentTask[]>({ kind: 'task:delete', id });
    setTasks(next);
    onDeleted?.(id);
  }

  async function clearAllTasks() {
    await sendToSW<AgentTask[]>({ kind: 'task:clear' });
    setTasks([]);
    onDeleted?.();
  }

  if (loading) return <section className="view active page-view"><div className="page-empty">Loading...</div></section>;
  if (tasks.length === 0) return <section className="view active page-view"><div className="page-empty">History is empty</div></section>;

  const normalizedQuery = query.trim().toLowerCase();
  const filteredTasks = normalizedQuery
    ? tasks.filter((t) => t.goal.toLowerCase().includes(normalizedQuery) || (t.modelUsed ?? '').toLowerCase().includes(normalizedQuery))
    : tasks;
  const dayGroups = groupTasksByDay(filteredTasks);

  return (
    <section className="view active page-view history-view">
      <div className="page-note">Review completed task traces, inspect execution logs, or replay previous goals.</div>

      <div className="history-toolbar">
        <input
          type="search"
          className="history-search"
          value={query}
          placeholder="Filter history…"
          aria-label="Filter history"
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button" className="text-btn danger-link" onClick={() => void clearAllTasks()}>
          Clear all
        </button>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="page-empty">No tasks matching &ldquo;{query}&rdquo;.</div>
      ) : (
        <div className="history-accordion">
          {dayGroups.map((group) => (
            <details key={group.key} className="history-day-group" open={Boolean(normalizedQuery) || group.isToday || dayGroups.length === 1}>
              <summary className="history-day-summary">
                <span className="history-day-label">{group.label}</span>
                <span className="history-day-count">{group.tasks.length} {group.tasks.length === 1 ? 'task' : 'tasks'}</span>
              </summary>
              <div className="ui-list history-list">
                {group.tasks.map((t) => (
                  <div key={t.id} className="ui-list-item history-item">
                    <div className="item-title history-goal">{t.goal}</div>

                    <div className="action-row controls">
                      <button className="secondary" onClick={() => void openTask(t.id)}>Open</button>
                      {(t.status === 'failed' || t.status === 'stopped') && onResumeCheckpoint && (
                        <button className="secondary" onClick={() => onResumeCheckpoint(t.id)}>Resume</button>
                      )}
                      <button className="secondary" onClick={() => onReplay(t.goal)}>Repeat</button>
                      <button className="secondary" onClick={() => void exportTask(t.id)}>Export</button>
                      <button className="danger" onClick={() => void removeTask(t.id)}>Delete</button>
                      <div className="history-meta">
                        <span className="item-meta step-detail">{new Date(t.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <span className={`status-pill status-${t.status}`} title={t.status}>
                          {t.status === 'done' ? '✓' : t.status === 'failed' ? '✕' : t.status === 'stopped' ? '⏹ stopped' : t.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}



function SkillsView({ settings, updateSetting }: {
  settings: Settings;
  updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
}) {
  const enabled = new Set(settings.enabledSkills ?? []);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [customSkills, setCustomSkills] = useState<CustomSkillDefinition[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [domainPattern, setDomainPattern] = useState('');
  const [keywords, setKeywords] = useState('');
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadCustomSkills = useCallback(async () => {
    try {
      const list = await sendToSW<CustomSkillDefinition[]>({ kind: 'custom_skill:list' });
      setCustomSkills(list);
    } catch {}
  }, []);

  useEffect(() => {
    void loadCustomSkills();
  }, [loadCustomSkills]);

  function toggleSkill(id: Settings['enabledSkills'][number]) {
    const next = enabled.has(id)
      ? (settings.enabledSkills ?? []).filter((skillId) => skillId !== id)
      : [...(settings.enabledSkills ?? []), id];
    updateSetting('enabledSkills', next);
  }

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function handleSaveCustomSkill(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) { setError('Skill name is required'); return; }
    if (!prompt.trim()) { setError('Skill instructions/prompt are required'); return; }

    const kwArray = keywords
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const domainsArray = domainPattern
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await sendToSW({
        kind: 'custom_skill:save',
        skill: {
          name: name.trim(),
          summary: summary.trim() || name.trim(),
          domains: domainsArray.length ? domainsArray : ['*'],
          keywords: kwArray.length ? kwArray : [name.trim().toLowerCase()],
          prompt: prompt.trim(),
          risk: 'safe',
          enabled: true,
        },
      });

      setName('');
      setSummary('');
      setDomainPattern('');
      setKeywords('');
      setPrompt('');
      setIsCreating(false);
      await loadCustomSkills();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleDeleteCustomSkill(id: string) {
    try {
      await sendToSW({ kind: 'custom_skill:delete', id });
      await loadCustomSkills();
    } catch {}
  }

  return (
    <section className="view active page-view skills-view">
      <div className="page-note">Reusable domain playbooks. Enabled skills guide the agent's actions when relevant sites or tasks are matched.</div>


      <div className="ui-list skills-list skills-list--built-in">
        {BUILT_IN_SKILLS.map((skill) => {
          const active = enabled.has(skill.id);
          const open = expanded.has(skill.id);
          return (
            <article key={skill.id} className={`ui-list-item skill-card ${active ? 'active' : ''}`}>
              <div className="skill-row" onClick={() => toggleExpand(skill.id)}>
                <span className="item-title skill-title">{skill.name}</span>
                <button
                  className={`toggle ${active ? 'on' : ''}`}
                  role="switch"
                  aria-checked={active}
                  onClick={(e) => { e.stopPropagation(); toggleSkill(skill.id); }}
                >
                  <span />
                </button>
              </div>
              {open && (
                <div className="skill-detail">
                  <p className="item-meta skill-desc">{skill.summary}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <button
        type="button"
        className={isCreating ? 'section-toggle open' : 'section-toggle'}
        aria-expanded={isCreating}
        title={isCreating ? 'Cancel' : 'Add custom skill'}
        onClick={() => setIsCreating((prev) => !prev)}
      >
        <span className="section-title">Custom Skills</span>
        <span className="section-toggle-count">{customSkills.length}</span>
      </button>

      {isCreating && (
        <form onSubmit={handleSaveCustomSkill} className="ui-form custom-skill-form" style={{ marginTop: '12px' }}>
          {error && <div className="banner err" style={{ margin: '0 0 10px 0' }}>{error}</div>}

          <input
            placeholder="Skill Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            placeholder="Summary / Short Description"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
          <input
            placeholder="Target Domains (comma separated)"
            value={domainPattern}
            onChange={(e) => setDomainPattern(e.target.value)}
          />
          <input
            placeholder="Trigger Keywords (comma separated)"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
          />
          <textarea
            style={{ minHeight: '80px', fontFamily: 'var(--font-mono)' }}
            placeholder="Agent Instructions / Prompt *"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />

          <div className="form-submit-row">
            <button type="button" className="action-btn ghost" onClick={() => setIsCreating(false)}>Cancel</button>
            <button type="submit" className="action-btn primary">Save skill</button>
          </div>
        </form>
      )}


      {customSkills.length > 0 && (
        <div className="ui-list skills-list" style={{ marginTop: '8px' }}>
          {customSkills.map((skill) => {
            const open = expanded.has(skill.id);
            return (
              <article key={skill.id} className="ui-list-item skill-card active">
                <div className="skill-row" onClick={() => toggleExpand(skill.id)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="item-title skill-title">{skill.name}</span>
                    <span className="status-pill" style={{ padding: '1px 5px', fontSize: '10px' }}>Custom</span>
                  </div>
                  <button
                    type="button"
                    className="text-btn danger-link"
                    onClick={(e) => { e.stopPropagation(); void handleDeleteCustomSkill(skill.id); }}
                    title="Delete custom skill"
                  >
                    Delete
                  </button>
                </div>
                {open && (
                  <div className="skill-detail custom-skill-detail" style={{ marginTop: '8px' }}>
                    <p className="item-meta skill-desc" style={{ marginBottom: '4px' }}>{skill.summary}</p>
                    {skill.domains.length > 0 && <div style={{ fontSize: '11px', color: 'var(--text2)', marginBottom: '2px' }}>Domains: {skill.domains.join(', ')}</div>}
                    {skill.keywords.length > 0 && <div style={{ fontSize: '11px', color: 'var(--text2)', marginBottom: '4px' }}>Keywords: {skill.keywords.join(', ')}</div>}
                    <pre className="custom-skill-instructions">{skill.prompt}</pre>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

    </section>
  );
}


function VaultView() {
  const [entries, setEntries] = useState<CredentialSummary[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [origin, setOrigin] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [label, setLabel] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    sendToSW<CredentialSummary[]>({ kind: 'credential:list' }).then(setEntries).catch((err) => setMessage(String(err)));
    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
        const url = tabs[0]?.url;
        if (!url || !/^https?:/.test(url)) return;
        setOrigin(new URL(url).origin);
      }).catch(() => {});
    }
  }, []);

  async function save() {
    setMessage(null);
    try {
      if (!origin.trim()) throw new Error('Origin is required');
      if (!username.trim()) throw new Error('Username is required');
      if (!password) throw new Error('Password is required');
      const next = await sendToSW<CredentialSummary[]>({
        kind: 'credential:set',
        entry: { origin: origin.trim(), username: username.trim(), password, label: label.trim() || undefined },
      });
      setEntries(next);
      setPassword('');
      setLabel('');
      setIsCreating(false);
      setMessage('Saved securely to Vault.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  async function remove(id: string) {
    const next = await sendToSW<CredentialSummary[]>({ kind: 'credential:delete', id });
    setEntries(next);
  }

  async function clear() {
    await sendToSW({ kind: 'credential:clear' });
    setEntries([]);
    setMessage('Vault cleared.');
  }

  return (
    <section className="view active page-view settings-view">
      <div className="page-note">Secure local credential storage. Passwords are saved safely in your encrypted extension environment for automated logins.</div>

      <div className="section-header-row">
        <button
          type="button"
          className={isCreating ? 'section-toggle top open' : 'section-toggle top'}
          aria-expanded={isCreating}
          onClick={() => { setIsCreating((prev) => !prev); setMessage(null); }}
        >
          <span className="section-title">Add credential</span>
          <span className="section-toggle-count">{entries.length}</span>
        </button>
        {entries.length > 0 && (
          <button type="button" className="text-btn danger-link" onClick={() => void clear()}>
            Clear vault
          </button>
        )}
      </div>

      {isCreating && (
        <div className="ui-form settings">
          <label>
            Site origin
            <input value={origin} placeholder="https://example.com" onChange={(e) => setOrigin(e.target.value)} />
          </label>
          <label>
            Username / email
            <input value={username} placeholder="you@example.com" autoComplete="username" onChange={(e) => setUsername(e.target.value)} />
          </label>
          <label>
            Password
            <SecretInput value={password} placeholder="••••••••" autoComplete="current-password" onChange={setPassword} />
          </label>
          <label>
            Label (optional)
            <input value={label} placeholder="Work account" onChange={(e) => setLabel(e.target.value)} />
          </label>
          <div className="form-submit-row">
            <button type="button" className="action-btn ghost" onClick={() => setIsCreating(false)}>Cancel</button>
            <button type="button" className="action-btn primary" onClick={() => void save()}>Save credential</button>
          </div>
        </div>
      )}

      {message && <div className="settings-note">{message}</div>}

      <div className="ui-list history-list">
        {entries.length === 0 ? (
          <div className="page-empty">No credentials saved in Vault. Click &ldquo;Add credential&rdquo; above to store one.</div>
        ) : entries.map((entry) => (
          <div key={entry.id} className="ui-list-item history-item">
            <div className="item-head step-head">
              <span className="item-meta step-detail">{new Date(entry.updatedAt).toLocaleString()}</span>
              <span className="status-pill">{entry.label || 'Credential'}</span>
            </div>
            <div className="item-title history-goal">{entry.origin}</div>

            <div className="item-meta step-detail">{entry.username} · stored securely</div>
            <div className="action-row controls">
              <button className="danger" onClick={() => void remove(entry.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function upsertStep(steps: AgentStep[], step: AgentStep): AgentStep[] {
  const idx = steps.findIndex((s) => s.id === step.id);
  if (idx < 0) return [...steps, step];
  const next = steps.slice();
  next[idx] = step;
  return next;
}

function getTaskAnswer(task: AgentTask | null): string | null {
  if (!task) return null;
  // A stopped run has no `done` step by definition; its answer is the summary
  // of what it managed to collect.
  if (task.status === 'stopped' && task.partialSummary) return formatAnswer(task.partialSummary);
  const doneStep = task.steps.slice().reverse().find((step) => step.toolCall?.name === 'done');
  const summary = doneStep?.result?.extracted ?? doneStep?.toolCall?.arguments.summary;
  if (summary !== undefined && summary !== null && summary !== '') return formatAnswer(summary);

  if (task.status === 'failed') {
    const failedStep = task.steps.slice().reverse().find((step) => step.status === 'fail' || step.result?.error);
    if (failedStep?.result?.error) return failedStep.result.error;
  }

  return null;
}

function isConfirmationCheckpoint(task: AgentTask | null): boolean {
  if (!task || task.status !== 'failed') return false;
  const answer = getTaskAnswer(task);
  if (!answer) return false;
  const normalized = answer.toLowerCase();
  if (
    normalized.includes('не удалось') ||
    normalized.includes('not found') ||
    normalized.includes('could not find') ||
    normalized.includes('unable to find') ||
    normalized.includes('login wall') ||
    normalized.includes('requires login')
  ) {
    return false;
  }
  return [
    'подтверд',
    'требуется подтверждение',
    'confirmation',
    'confirm',
    'extension will confirm',
    'extension can show the confirmation',
    'extension confirmation',
    'final click',
    'critical action',
    'кликнуть',
  ].some((marker) => normalized.includes(marker));
}

function formatAnswer(value: unknown): string {
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2);
}


function UserGoalCard({ goal, attachments }: { goal: string; attachments?: TaskAttachment[] }) {
  return (
    <div className="user-goal-card">
      <div className="user-goal-label">Goal</div>
      <div className="user-goal-text">{goal}</div>
      {attachments && attachments.length > 0 && (
        <div className="user-goal-files">
          {attachments.map((file) => (
            <span key={file.id} className="user-goal-file" title={file.name}>
              <Icon name="paperclip" />
              <span>{file.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function toDatetimeLocal(timestamp: number): string {
  const date = new Date(timestamp);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export { renderMarkdown } from './utils/markdown';
