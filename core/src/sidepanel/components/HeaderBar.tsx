import { useEffect, useRef, useState } from 'react';

import type { Settings } from '@/lib/types';
import { PROFILE_TO_MODEL, resolveOllamaModel } from '@/lib/types';
import { Icon } from './Icon';

export type View = 'task' | 'history' | 'skills' | 'vault' | 'schedule' | 'settings';

const PROVIDER_OPTIONS: { value: Settings['provider']; label: string }[] = [
  { value: 'ollama', label: 'Ollama (Local)' },
  { value: 'mlx', label: 'MLX (Local)' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'openrouter', label: 'OpenRouter' },
  { value: 'xai', label: 'xAI (Grok)' },
  { value: 'siliconflow', label: 'SiliconFlow' },
  { value: 'openai-compatible', label: 'OpenAI-compatible' },
];

interface ActiveTabInfo {
  host: string;
  restricted: boolean;
}

function parseTabInfo(url?: string): ActiveTabInfo | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { host: parsed.hostname.replace(/^www\./, ''), restricted: false };
    }
    return { host: `${parsed.protocol.replace(':', '')} page`, restricted: true };
  } catch {
    return null;
  }
}

export function ollamaModelName(settings: Settings): string {
  return resolveOllamaModel(settings.ollamaModel, PROFILE_TO_MODEL[settings.profile]);
}

function currentModelLabel(settings: Settings): string {
  if (settings.provider === 'anthropic') return settings.anthropicModel || 'Claude 3.7 Sonnet';
  if (settings.provider === 'openai') return settings.openaiModel || 'OpenAI';
  if (settings.provider === 'gemini') return settings.geminiModel || 'Gemini 2.5 Flash';
  if (settings.provider === 'xai') return settings.xaiModel || 'Grok';
  if (settings.provider === 'openrouter') return settings.openRouterModel || 'OpenRouter';
  if (settings.provider === 'siliconflow') return settings.siliconFlowModel || 'SiliconFlow';
  if (settings.provider === 'mlx') return settings.mlxModel || 'MLX Local';
  if (settings.provider === 'deepseek') return settings.deepseekModel || 'DeepSeek';
  if (settings.provider === 'openai-compatible') return settings.openAiCompatibleModel || 'Custom endpoint';
  return ollamaModelName(settings);
}

function compactModelLabel(value: string): string {
  const cleaned = value
    .replace(/^google\//, '')
    .replace(/^gemini /i, 'Gemini ')
    .replace(/^mlx-community\//, '')
    .replace(/-/g, ' ')
    .replace(/\bnon reasoning\b/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^claude/i.test(cleaned)) return 'Claude 3.7';
  if (/^gpt 5 mini$/i.test(cleaned)) return 'GPT-5 Mini';
  if (/^grok 4 1 fast/i.test(cleaned)) return 'Grok 4.1 Fast';
  if (/gemma 4 31b/i.test(cleaned)) return 'Gemma 4 31B';
  if (/qwen2\.5 vl/i.test(cleaned)) return 'Qwen2.5 VL';
  return cleaned.length > 20 ? `${cleaned.slice(0, 19)}…` : cleaned;
}

function getEditableModelValue(settings: Settings): { key: keyof Settings; value: string; placeholder: string } {
  switch (settings.provider) {
    case 'anthropic':
      return { key: 'anthropicModel', value: settings.anthropicModel, placeholder: 'claude-3-7-sonnet-20250219' };
    case 'openai':
      return { key: 'openaiModel', value: settings.openaiModel, placeholder: 'gpt-5-mini' };
    case 'gemini':
      return { key: 'geminiModel', value: settings.geminiModel, placeholder: 'gemini-2.5-flash' };
    case 'deepseek':
      return { key: 'deepseekModel', value: settings.deepseekModel, placeholder: 'deepseek-v4-flash' };
    case 'openrouter':
      return { key: 'openRouterModel', value: settings.openRouterModel, placeholder: 'google/gemma-4-31b-it' };
    case 'xai':
      return { key: 'xaiModel', value: settings.xaiModel, placeholder: 'grok-4-1-fast-non-reasoning' };
    case 'siliconflow':
      return { key: 'siliconFlowModel', value: settings.siliconFlowModel, placeholder: 'Qwen/Qwen2.5-VL-72B-Instruct' };
    case 'mlx':
      return { key: 'mlxModel', value: settings.mlxModel, placeholder: 'mlx-community/Qwen2.5-VL-7B-Instruct-4bit' };
    case 'openai-compatible':
      return { key: 'openAiCompatibleModel', value: settings.openAiCompatibleModel, placeholder: 'qwen2.5-vl-7b-instruct' };
    case 'ollama':
    default:
      return { key: 'ollamaModel', value: settings.ollamaModel, placeholder: ollamaModelName(settings) };
  }
}

export function HeaderBar({
  logoUrl,
  statusTone,
  view,
  setView,
  settings,
  updateSetting,
  ollamaModels,
  hasTask,
  canResetTask,
  onNewTask,
}: {
  logoUrl: string;
  statusTone: string;
  view: View;
  setView: (v: View) => void;
  settings: Settings;
  updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  ollamaModels?: string[];
  hasTask: boolean;
  canResetTask: boolean;
  onNewTask: () => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tabInfo, setTabInfo] = useState<ActiveTabInfo | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) return undefined;

    const refreshTab = () => {
      chrome.tabs
        .query({ active: true, currentWindow: true })
        .then((tabs) => setTabInfo(parseTabInfo(tabs[0]?.url)))
        .catch(() => {});
    };

    refreshTab();

    const onActivated = () => refreshTab();
    const onUpdated = (_tabId: number, changeInfo: { url?: string; status?: string }) => {
      if (changeInfo.url || changeInfo.status === 'complete') refreshTab();
    };

    chrome.tabs.onActivated?.addListener(onActivated);
    chrome.tabs.onUpdated?.addListener(onUpdated);
    return () => {
      chrome.tabs.onActivated?.removeListener(onActivated);
      chrome.tabs.onUpdated?.removeListener(onUpdated);
    };
  }, []);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onPointerDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  const fullModel = currentModelLabel(settings);
  const editableModel = getEditableModelValue(settings);

  return (
    <>
      <header className="header">
        <div className="brand-group">
          <h1>
            <span className="brand-mark">
              <img src={logoUrl} alt="" />
              <span className={`brand-status ${statusTone}`} />
            </span>
            <span className="brand-text">
              <span className="brand-name">WebOperator</span>
              {tabInfo && (
                <span
                  className={tabInfo.restricted ? 'active-tab-pill restricted' : 'active-tab-pill'}
                  title={tabInfo.restricted ? 'Chrome blocks extensions on system pages' : `Target tab: ${tabInfo.host}`}
                >
                  <span className="active-tab-dot" />
                  {tabInfo.host}
                </span>
              )}
            </span>
          </h1>
        </div>

        <div className="header-actions" ref={pickerRef}>
          <button
            type="button"
            className={pickerOpen ? 'model-chip open' : 'model-chip'}
            aria-expanded={pickerOpen}
            aria-label={`Model: ${fullModel}`}
            onClick={() => setPickerOpen((prev) => !prev)}
            title={`Active: ${fullModel} (click to switch model)`}
          >
            <span className="model-chip-label">{compactModelLabel(fullModel)}</span>
            <Icon name="chevron-down" />
          </button>

          {hasTask && (
            <button
              type="button"
              className="icon-btn"
              title={canResetTask ? 'New task' : 'Stop current task before starting a new one'}
              aria-label="New task"
              disabled={!canResetTask}
              onClick={() => {
                onNewTask();
                setView('task');
              }}
            >
              <Icon name="plus" />
            </button>
          )}

          <button
            type="button"
            className={view === 'settings' ? 'icon-btn active' : 'icon-btn'}
            title="Settings"
            aria-label="Settings"
            onClick={() => {
              setPickerOpen(false);
              setView(view === 'settings' ? 'task' : 'settings');
            }}
          >
            <Icon name="settings" />
            <span className="sr-only">Settings</span>
          </button>

          {pickerOpen && (
            <div className="model-popover" role="dialog" aria-label="Quick model switcher">
              <div className="model-popover-section">
                <span className="model-popover-label">Provider</span>
                <div className="model-provider-grid">
                  {PROVIDER_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={settings.provider === opt.value ? 'model-provider-btn active' : 'model-provider-btn'}
                      onClick={() => updateSetting('provider', opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="model-popover-section">
                <label className="model-popover-field">
                  <span className="model-popover-label">Model ID</span>
                  <input
                    value={editableModel.value}
                    placeholder={editableModel.placeholder}
                    onChange={(e) => updateSetting(editableModel.key, e.target.value as never)}
                  />
                </label>
                {settings.provider === 'ollama' && ollamaModels && ollamaModels.length > 0 && (
                  <div className="model-preset-chips">
                    {ollamaModels.slice(0, 6).map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={ollamaModelName(settings) === m ? 'model-preset-chip active' : 'model-preset-chip'}
                        onClick={() => updateSetting('ollamaModel', m)}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="model-popover-footer">
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setPickerOpen(false);
                    setView('settings');
                  }}
                >
                  API keys &amp; advanced settings →
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <nav className="tab-nav" aria-label="Views">
        <button className={view === 'task' ? 'tab-item active' : 'tab-item'} onClick={() => setView('task')}>Task</button>
        <button className={view === 'history' ? 'tab-item active' : 'tab-item'} onClick={() => setView('history')}>History</button>
        <button className={view === 'schedule' ? 'tab-item active' : 'tab-item'} onClick={() => setView('schedule')}>Schedule</button>
        <button className={view === 'skills' ? 'tab-item active' : 'tab-item'} onClick={() => setView('skills')}>Skills</button>
        <button className={view === 'vault' ? 'tab-item active' : 'tab-item'} onClick={() => setView('vault')}>Vault</button>
      </nav>
    </>
  );
}
