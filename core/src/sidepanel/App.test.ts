import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

async function loadRenderer() {
  vi.stubGlobal('chrome', {
    runtime: {
      getURL: (path: string) => path,
      onMessage: {
        addListener: vi.fn(),
        removeListener: vi.fn(),
      },
    },
  });
  return import('./App');
}

describe('side panel startup', () => {
  it('renders navigation and the task input without starter prompts', async () => {
    const { App } = await loadRenderer();

    const html = renderToStaticMarkup(createElement(App));

    expect(html).toContain('WebOperator');
    expect(html).not.toMatch(/brand-status|active-tab-pill/);
    expect(html).toContain('aria-label="Settings"');
    expect(html).toContain('Settings');
    expect(html).not.toMatch(/Describe a goal in plain language|Summarize the current page|Scroll and screenshot the page|Compare info across tabs/);
    expect(html).toContain('<textarea');
    expect(html).toContain('aria-label="Improve task prompt"');
    expect(html.indexOf('aria-label="Attach file"')).toBeLessThan(html.indexOf('aria-label="Improve task prompt"'));
    // Resting composer hides the Pause control until a task is running or paused.
    expect(html).not.toContain('run-control-pill');
  });

  it('shows contextual Pause/Resume and New task controls according to task state', async () => {
    await loadRenderer();
    const { Composer } = await import('./components/Composer');
    const { HeaderBar } = await import('./components/HeaderBar');
    const { DEFAULT_SETTINGS } = await import('@/lib/types');

    const runningComposer = renderToStaticMarkup(createElement(Composer, {
      goal: '',
      setGoal: vi.fn(),
      task: {
        id: 't1',
        goal: 'Test',
        tabId: 1,
        status: 'running',
        steps: [],
        createdAt: 0,
        updatedAt: 0,
        profile: 'fast',
      },
      running: true,
      paused: false,
      isStarting: false,
      attachments: [],
      isAttaching: false,
      attachError: null,
      onAttach: vi.fn(),
      onRemoveAttachment: vi.fn(),
      onNewTask: vi.fn(),
      onStart: vi.fn(),
      onPauseToggle: vi.fn(),
      onStop: vi.fn(),
    }));
    expect(runningComposer).toContain('Pause');
    expect(runningComposer).toContain('aria-label="Stop"');

    const header = renderToStaticMarkup(createElement(HeaderBar, {
      logoUrl: 'icon.png',
      view: 'task',
      setView: vi.fn(),
      settings: DEFAULT_SETTINGS,
      updateSetting: vi.fn(),
    }));
    expect(runningComposer).toContain('aria-label="New task" disabled');
    expect(header).not.toContain('aria-label="New task"');
    expect(header).toContain('alt="WebOperator"');
    expect(header).not.toContain('>WebOperator<');
    expect(header).not.toMatch(/>(Skills|Vault)<\/button>/);
  });
});

describe('renderMarkdown', () => {
  it('does not allow markdown link URLs to break out of href attributes', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown('[click](https://example.com" onmouseover="alert(1))');

    expect(html).not.toContain('<a ');
    expect(html).not.toContain('onmouseover');
    expect(html).toContain('click');
  });

  it('does not render javascript URLs as clickable links', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown('[click](javascript:alert(1))');

    expect(html).not.toContain('<a ');
    expect(html).toContain('click');
    expect(html).not.toContain('javascript:');
  });

  it('renders safe http links with noopener and noreferrer', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown('[site](https://example.com/path?q=1)');

    expect(html).toContain('<a href="https://example.com/path?q=1"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('decodes a link once, so an escaped entity in the URL stays an entity', async () => {
    const { renderMarkdown } = await loadRenderer();
    const { unescapeHtml } = await import('./utils/markdown');

    expect(unescapeHtml('&amp;lt;b&amp;gt; &lt;i&gt; a&amp;b')).toBe('&lt;b&gt; <i> a&b');
    const html = renderMarkdown('[q](https://example.com/?a=1&b=&lt;x&gt;)');
    expect(html).toContain('href="https://example.com/?a=1&amp;b=&amp;lt;x&amp;gt;"');
    expect(html).not.toContain('<x>');
  });

  it('escapes markdown link labels before rendering safe links', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown('[<script>alert(1)</script>](https://example.com)');

    expect(html).toContain('>link</a>');
    expect(html).not.toContain('<script>');
  });

  it('keeps asterisks inside inline code out of the emphasis passes', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown('restart it with `OLLAMA_ORIGINS="http://localhost:*,http://127.0.0.1:*"`.');

    expect(html).toContain('<code>OLLAMA_ORIGINS="http://localhost:*,http://127.0.0.1:*"</code>');
    expect(html).not.toContain('<em>');
  });

  it('keeps ordered list content in a single grid cell', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown('1. **Euronews**: Опубликован видео выпуск');

    expect(html).toContain('<span class="answer-list-index">1.</span><span class="answer-list-body"><strong>Euronews</strong>: Опубликован видео выпуск</span>');
  });

  it('renders markdown tables as fitted tables', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown(`
| Дата | Событие |
| --- | --- |
| 19 мая | Новости Испании |
`);

    expect(html).toContain('<div class="answer-table-fit"><table>');
    expect(html).toContain('<th>Дата</th>');
    expect(html).toContain('<td>Новости Испании</td>');
    expect(html).not.toContain('| --- | --- |');
  });

  it('keeps markdown table cell content escaped and link-safe', async () => {
    const { renderMarkdown } = await loadRenderer();

    const html = renderMarkdown(`
| Name | Link |
| --- | --- |
| <script>alert(1)</script> | [bad](javascript:alert) |
`);

    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('<td>bad</td>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:');
  });
});


describe('answer link labels', () => {
  it('hides Markdown labels and bare URLs behind link, preserving destinations', async () => {
    const { renderMarkdown } = await loadRenderer();
    const html = renderMarkdown('[Source](https://example.com/a) and https://example.com/b?x=1&y=2.');
    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain('href="https://example.com/b?x=1&amp;y=2"');
    expect(html.match(/>link<\/a>/g)).toHaveLength(2);
    expect(html).not.toContain('Source');
    expect(html).toContain('</a>.');
  });

  it('keeps literal URLs inside code intact', async () => {
    const { renderMarkdown } = await loadRenderer();
    expect(renderMarkdown('`https://example.com/a`')).toBe('<code>https://example.com/a</code>');
  });
});

describe('task trace and sticky action cards', () => {
  it('renders human-readable step headlines without raw screenshot clutter when collapsed', async () => {
    await loadRenderer();
    const { StepRow } = await import('./components/StepRow');
    const step = {
      id: 's1',
      index: 0,
      status: 'ok' as const,
      startedAt: 100,
      finishedAt: 900,
      usedVision: true,
      screenshotDataUrl: 'data:image/png;base64,AAAA',
      toolCall: { name: 'click' as const, arguments: { ref: '@e12', label: 'Sign in', reason: 'open login form' } },
      result: { ok: true, durationMs: 800 },
    };

    const collapsed = renderToStaticMarkup(createElement(StepRow, {
      step,
      profile: 'fast',
      expanded: false,
      onToggle: vi.fn(),
    }));
    expect(collapsed).toContain('Click &quot;Sign in&quot; — open login form');
    expect(collapsed).toContain('800ms');
    expect(collapsed).toContain('vision');
    expect(collapsed).not.toContain('data:image/png;base64,AAAA');

    const expanded = renderToStaticMarkup(createElement(StepRow, {
      step,
      profile: 'fast',
      expanded: true,
      onToggle: vi.fn(),
    }));
    expect(expanded).toContain('data:image/png;base64,AAAA');
    expect(expanded).toContain('Tool call');
  });

  it('renders tactile actions in ConfirmBox, ChallengeBanner, and live status in AnswerPanel', async () => {
    await loadRenderer();
    const { ConfirmBox } = await import('./components/ConfirmBox');
    const { ChallengeBanner } = await import('./components/ChallengeBanner');
    const { AnswerPanel } = await import('./components/AnswerPanel');

    const task = {
      id: 't2',
      goal: 'Submit order',
      tabId: 7,
      status: 'running' as const,
      steps: [{
        id: 's1',
        index: 0,
        status: 'running' as const,
        startedAt: 0,
        toolCall: { name: 'navigate' as const, arguments: { url: 'https://www.example.com/checkout' } },
      }],
      createdAt: 0,
      updatedAt: 0,
      profile: 'fast' as const,
    };

    const confirmHtml = renderToStaticMarkup(createElement(ConfirmBox, { task, onDecide: vi.fn() }));
    expect(confirmHtml).toContain('Navigate to example.com/checkout');
    expect(confirmHtml).toContain('Allow action');
    expect(confirmHtml).toContain('Cancel');

    const challengeHtml = renderToStaticMarkup(createElement(ChallengeBanner, {
      pauseReason: {
        kind: 'bot_challenge',
        challengeType: 'recaptcha',
        url: 'https://example.com/verify',
        title: 'Verify you are human',
        tabId: 7,
        note: 'Solve challenge in tab',
        since: 0,
      },
      onShowTab: vi.fn(),
      onResume: vi.fn(),
    }));
    expect(challengeHtml).toContain('reCAPTCHA verification');
    expect(challengeHtml).toContain('Show tab');
    expect(challengeHtml).toContain('Solved — Resume');

    const pendingAnswerHtml = renderToStaticMarkup(createElement(AnswerPanel, {
      answer: null,
      task,
      isConfirmationCheckpoint: () => false,
    }));
    expect(pendingAnswerHtml).toContain('In progress');
    expect(pendingAnswerHtml).toContain('Step 1 · Navigate to example.com/checkout');
  });

  it('renders labeled provider fields once and shows secret toggle when key is present', async () => {
    await loadRenderer();
    const { SettingsPanel } = await import('./components/SettingsPanel');
    const { DEFAULT_SETTINGS } = await import('@/lib/types');

    const geminiHtml = renderToStaticMarkup(createElement(SettingsPanel, {
      settings: { ...DEFAULT_SETTINGS, provider: 'gemini', geminiApiKey: 'AIza-test' },
      updateSetting: vi.fn(),
      skills: 'Skills content',
      vault: 'Vault content',
    }));
    expect(geminiHtml).toContain('<summary>Skills</summary></details>');
    expect(geminiHtml).toContain('<summary>Vault</summary></details>');
    expect(geminiHtml.match(/Gemini API Key/g)).toHaveLength(1);
    expect(geminiHtml.match(/Gemini Model/g)).toHaveLength(1);
    expect(geminiHtml).toContain('aria-label="Show secret"');
  });
});
