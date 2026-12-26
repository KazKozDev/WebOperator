import { useState, type ReactNode } from 'react';

import type { Settings } from '@/lib/types';
import { sendToSW } from '@/lib/messaging';

type SelectOption<T extends string | number> = { value: T; label: string };

export function SelectField<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);
  return (
    <details className="select-field" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="select-field-summary">{current ? current.label : String(value)}</summary>
      <div className="select-field-options">
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            className={option.value === value ? 'select-field-option active' : 'select-field-option'}
            onClick={() => {
              onChange(option.value);
              setOpen(false);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </details>
  );
}

export function SecretInput({
  value,
  placeholder,
  autoComplete,
  onChange,
}: {
  value: string;
  placeholder: string;
  autoComplete?: string;
  onChange: (next: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="secret-input-wrap">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
      />
      {value.length > 0 && (
        <button
          type="button"
          className="secret-toggle-btn"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide secret' : 'Show secret'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      )}
    </div>
  );
}

function splitList(v: string): string[] {
  return v.split(',').map((s) => s.trim()).filter(Boolean);
}

function SettingsAccordion({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <details className="settings-advanced" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{title}</summary>
      {open && children}
    </details>
  );
}

export function SettingsPanel({
  settings,
  updateSetting,
  skills,
  vault,
}: {
  skills: ReactNode;
  vault: ReactNode;
  settings: Settings;
  updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
}) {
  const [cacheMessage, setCacheMessage] = useState('');

  return (
    <section className="view active page-view settings-view">
      <div className="page-note">Configure AI model providers, API credentials, vision modes, and browser execution policies.</div>
      <div className="ui-form settings">
        <SelectField
          value={settings.provider}
          onChange={(value) => updateSetting('provider', value as Settings['provider'])}
          options={[
            { value: 'anthropic', label: 'Provider: Anthropic (Claude)' },
            { value: 'deepseek', label: 'Provider: DeepSeek' },
            { value: 'gemini', label: 'Provider: Google Gemini' },
            { value: 'mlx', label: 'Provider: MLX (Local)' },
            { value: 'ollama', label: 'Provider: Ollama (Local)' },
            { value: 'openai', label: 'Provider: OpenAI' },
            { value: 'openai-compatible', label: 'Provider: OpenAI-compatible (custom URL)' },
            { value: 'openrouter', label: 'Provider: OpenRouter' },
            { value: 'siliconflow', label: 'Provider: SiliconFlow' },
            { value: 'xai', label: 'Provider: xAI' },
          ]}
        />

        {settings.provider === 'anthropic' && (
          <>
            <label>
              Anthropic API Key
              <SecretInput
                value={settings.anthropicApiKey}
                onChange={(v) => updateSetting('anthropicApiKey', v)}
                placeholder="sk-ant-..."
              />
            </label>
            <label>
              Claude Model
              <input
                value={settings.anthropicModel}
                onChange={(e) => updateSetting('anthropicModel', e.target.value)}
                placeholder="e.g. claude-3-7-sonnet-20250219"
              />
            </label>
          </>
        )}

        {settings.provider === 'ollama' && (
          <>
            <label>
              Ollama URL
              <input
                value={settings.ollamaUrl}
                onChange={(e) => updateSetting('ollamaUrl', e.target.value)}
                placeholder="http://127.0.0.1:11434"
              />
            </label>
            <label>
              Ollama Model
              <input
                value={settings.ollamaModel}
                onChange={(e) => updateSetting('ollamaModel', e.target.value)}
                placeholder="e.g. qwen2.5-vl:7b"
              />
            </label>
            <label>
              Context Window (tokens)
              <input
                type="number"
                min={0}
                step={1024}
                value={settings.ollamaNumCtx || ''}
                onChange={(e) => updateSetting('ollamaNumCtx', Number(e.target.value) || 0)}
                placeholder="Default: 16384"
              />
            </label>
          </>
        )}

        {settings.provider === 'openai' && (
          <>
            <label>
              OpenAI API Key
              <SecretInput
                value={settings.openaiApiKey}
                onChange={(v) => updateSetting('openaiApiKey', v)}
                placeholder="sk-..."
              />
            </label>
            <label>
              OpenAI Model
              <input
                value={settings.openaiModel}
                onChange={(e) => updateSetting('openaiModel', e.target.value)}
                placeholder="e.g. gpt-5-mini"
              />
            </label>
          </>
        )}

        {settings.provider === 'openai-compatible' && (
          <>
            <label>
              Base URL
              <input
                value={settings.openAiCompatibleBaseUrl}
                onChange={(e) => updateSetting('openAiCompatibleBaseUrl', e.target.value)}
                placeholder="e.g. http://127.0.0.1:8080/v1"
              />
            </label>
            <label>
              API Key (optional)
              <SecretInput
                value={settings.openAiCompatibleApiKey}
                onChange={(v) => updateSetting('openAiCompatibleApiKey', v)}
                placeholder="leave empty for a local server"
              />
            </label>
            <label>
              Model
              <input
                value={settings.openAiCompatibleModel}
                onChange={(e) => updateSetting('openAiCompatibleModel', e.target.value)}
                placeholder="e.g. qwen2.5-vl-7b-instruct"
              />
            </label>
            <div className="settings-note">
              Any server speaking the OpenAI chat-completions dialect — LM Studio, vLLM, llama.cpp,
              LiteLLM, Together, Groq, or a corporate gateway. Paste the host, the <code>/v1</code>{' '}
              root, or the full endpoint. Model must support function calling, plus vision if you
              leave screenshots on.
            </div>
          </>
        )}

        {settings.provider === 'gemini' && (
          <>
            <label>
              Gemini API Key
              <SecretInput
                value={settings.geminiApiKey}
                onChange={(v) => updateSetting('geminiApiKey', v)}
                placeholder="AIza..."
              />
            </label>
            <label>
              Gemini Model
              <input
                value={settings.geminiModel}
                onChange={(e) => updateSetting('geminiModel', e.target.value)}
                placeholder="e.g. gemini-2.5-flash"
              />
            </label>
            <div className="settings-note">
              Get a key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>. Uses Gemini&apos;s OpenAI-compatible chat completions endpoint.
            </div>
          </>
        )}

        {settings.provider === 'xai' && (
          <>
            <label>
              xAI API Key
              <SecretInput
                value={settings.xaiApiKey}
                onChange={(v) => updateSetting('xaiApiKey', v)}
                placeholder="xai-..."
              />
            </label>
            <label>
              xAI Model
              <input
                value={settings.xaiModel}
                onChange={(e) => updateSetting('xaiModel', e.target.value)}
                placeholder="e.g. grok-4-1-fast-non-reasoning"
              />
            </label>
          </>
        )}

        {settings.provider === 'openrouter' && (
          <>
            <label>
              OpenRouter API Key
              <SecretInput
                value={settings.openRouterApiKey}
                onChange={(v) => updateSetting('openRouterApiKey', v)}
                placeholder="sk-or-..."
              />
            </label>
            <label>
              OpenRouter Model
              <input
                value={settings.openRouterModel}
                onChange={(e) => updateSetting('openRouterModel', e.target.value)}
                placeholder="e.g. google/gemma-4-31b-it"
              />
            </label>
          </>
        )}

        {settings.provider === 'deepseek' && (
          <>
            <label>
              DeepSeek API Key
              <SecretInput
                value={settings.deepseekApiKey}
                onChange={(v) => updateSetting('deepseekApiKey', v)}
                placeholder="sk-..."
              />
            </label>
            <label>
              DeepSeek Model
              <input
                value={settings.deepseekModel}
                onChange={(e) => updateSetting('deepseekModel', e.target.value)}
                placeholder="e.g. deepseek-v4-flash"
              />
            </label>
          </>
        )}

        {settings.provider === 'siliconflow' && (
          <>
            <label>
              SiliconFlow API Key
              <SecretInput
                value={settings.siliconFlowApiKey}
                onChange={(v) => updateSetting('siliconFlowApiKey', v)}
                placeholder="sk-..."
              />
            </label>
            <label>
              SiliconFlow Model
              <input
                value={settings.siliconFlowModel}
                onChange={(e) => updateSetting('siliconFlowModel', e.target.value)}
                placeholder="e.g. Qwen/Qwen2.5-VL-72B-Instruct"
              />
            </label>
            <div className="settings-note">
              Get a key at <a href="https://cloud.siliconflow.com/account/ak" target="_blank" rel="noreferrer">cloud.siliconflow.com</a>. Model must support vision + function calling.
            </div>
          </>
        )}

        {settings.provider === 'mlx' && (
          <>
            <label>
              MLX API Key (optional)
              <SecretInput
                value={settings.mlxApiKey}
                onChange={(v) => updateSetting('mlxApiKey', v)}
                placeholder="leave empty for local server"
              />
            </label>
            <label>
              MLX Model
              <input
                value={settings.mlxModel}
                onChange={(e) => updateSetting('mlxModel', e.target.value)}
                placeholder="e.g. mlx-community/Qwen2.5-VL-7B-Instruct-4bit"
              />
            </label>
          </>
        )}

        <details className="settings-advanced">
          <summary>Advanced Settings</summary>
          <div className="settings-advanced-body">
            <SelectField
              value={settings.screenshotPolicy}
              onChange={(value) => updateSetting('screenshotPolicy', value as Settings['screenshotPolicy'])}
              options={[
                { value: 'auto', label: 'Vision: Auto' },
                { value: 'always', label: 'Vision: Always' },
                { value: 'never', label: 'Vision: Never' },
              ]}
            />
            <SelectField
              value={settings.thinkingPolicy}
              onChange={(value) => updateSetting('thinkingPolicy', value as Settings['thinkingPolicy'])}
              options={[
                { value: 'auto', label: 'Thinking: Auto' },
                { value: 'always', label: 'Thinking: Always' },
                { value: 'never', label: 'Thinking: Never' },
              ]}
            />
            <SelectField
              value={settings.contextCompressor}
              onChange={(value) => updateSetting('contextCompressor', value as Settings['contextCompressor'])}
              options={[
                { value: 'off', label: 'Context compressor: Off (deterministic)' },
                { value: 'same', label: 'Context compressor: Same model' },
                { value: 'cloud', label: 'Context compressor: Cloud (DeepSeek/Gemini)' },
              ]}
            />
            <SelectField
              value={settings.visualTokenBudget}
              onChange={(value) => updateSetting('visualTokenBudget', value as Settings['visualTokenBudget'])}
              options={[70, 140, 280, 560, 1120].map((n) => ({ value: n, label: `Vision budget: ${n} tokens` }))}
            />
            <SelectField
              value={settings.visualTokenBudgetVerify}
              onChange={(value) => updateSetting('visualTokenBudgetVerify', value as Settings['visualTokenBudgetVerify'])}
              options={[70, 140, 280, 560, 1120].map((n) => ({ value: n, label: `Verify budget: ${n} tokens` }))}
            />

            <label>
              Action timeout (ms)
              <input
                type="number"
                value={settings.actionTimeoutMs}
                onChange={(e) => updateSetting('actionTimeoutMs', Number(e.target.value))}
                placeholder="10000"
              />
            </label>
            <label>
              Domain whitelist
              <input
                value={settings.whitelist.join(', ')}
                placeholder="e.g. example.com, *.mysite.org"
                onChange={(e) => updateSetting('whitelist', splitList(e.target.value))}
              />
            </label>
            <label>
              Domain blacklist
              <input
                value={settings.blacklist.join(', ')}
                placeholder="e.g. bank.com, *.paypal.com"
                onChange={(e) => updateSetting('blacklist', splitList(e.target.value))}
              />
            </label>

            <div className="settings-toggle-row">
              <span>Action cache</span>
              <button
                type="button"
                className={settings.useActionCache ? 'toggle on' : 'toggle'}
                role="switch"
                aria-checked={settings.useActionCache}
                onClick={() => updateSetting('useActionCache', !settings.useActionCache)}
              >
                <span />
              </button>
            </div>
            <div className="settings-toggle-row">
              <span>Reload page before task</span>
              <button
                type="button"
                className={settings.resetPageOnStart ? 'toggle on' : 'toggle'}
                role="switch"
                aria-checked={settings.resetPageOnStart}
                onClick={() => updateSetting('resetPageOnStart', !settings.resetPageOnStart)}
              >
                <span />
              </button>
            </div>
            <div className="settings-toggle-row">
              <span>Follow active tab</span>
              <button
                type="button"
                className={settings.followActiveTab ? 'toggle on' : 'toggle'}
                role="switch"
                aria-checked={settings.followActiveTab}
                onClick={() => updateSetting('followActiveTab', !settings.followActiveTab)}
              >
                <span />
              </button>
            </div>

            <label>
              Cache TTL (days)
              <input
                type="number"
                min={1}
                max={365}
                value={settings.cacheTtlDays}
                placeholder="30"
                onChange={(e) => updateSetting('cacheTtlDays', Number(e.target.value))}
              />
            </label>

            <div className="action-row" style={{ marginTop: '8px' }}>
              <button
                type="button"
                className="action-btn ghost"
                onClick={async () => {
                  const res = await sendToSW<{ ok: boolean; removed: number }>({ kind: 'cache:clear' });
                  setCacheMessage(`Removed entries: ${res.removed}`);
                }}
              >
                Clear action cache
              </button>
            </div>
            {cacheMessage && <div className="settings-note">{cacheMessage}</div>}
          </div>
        </details>

        <details className="settings-advanced">
          <summary>Agent Connection (MCP)</summary>
          <div className="settings-advanced-body">
            <div className="settings-note">
              <p style={{ marginTop: 0 }}>
                An external agent — Hermes, OpenClaw, or any MCP client — can use this browser as its tool.
                The local bridge exposes ten MCP tools over stdio: <code>browser_snapshot</code>, <code>browser_navigate</code>,{' '}
                <code>browser_click</code>, <code>browser_type</code>, <code>browser_press</code>, <code>browser_scroll</code>,{' '}
                <code>browser_screenshot</code>, <code>browser_extract</code>, <code>browser_solve_captcha</code>, and{' '}
                <code>weboperator_execute_goal</code>.
              </p>
              <p>Setup (macOS or Linux), from the repository root:</p>
              <pre>{'cd weboperator-bridge\n./install.sh\nnode mcp-server.js'}</pre>
              <p>
                <code>install.sh</code> registers the Native Messaging host that connects those calls to the active Chrome or
                Brave tab. Ready-made configs for Hermes and OpenClaw ship in <code>weboperator-bridge/</code>.
              </p>
              <p>
                Defaults: HTTP <code>127.0.0.1:8765</code>, socket <code>/tmp/weboperator-bridge.sock</code>, log{' '}
                <code>/tmp/weboperator-bridge.log</code>. Set <code>WEBOPERATOR_API_TOKEN</code> and{' '}
                <code>WEBOPERATOR_ALLOW_UNAUTHENTICATED_BRIDGE=0</code> to reject unauthenticated bridge calls —
                unauthenticated is the default.
              </p>
              <p style={{ marginBottom: 0 }}>
                Full tool schemas and the message format:{' '}
                <a href="https://github.com/KazKozDev/WebOperator/blob/main/docs/agent-protocol.md" target="_blank" rel="noreferrer">agent-protocol.md</a>.
              </p>
            </div>
          </div>
        </details>

        <SettingsAccordion title="Skills">{skills}</SettingsAccordion>
        <SettingsAccordion title="Vault">{vault}</SettingsAccordion>
      </div>
    </section>
  );
}
