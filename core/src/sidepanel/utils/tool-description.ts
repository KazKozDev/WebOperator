import type { AgentStep } from '@/lib/types';

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function formatHostOrUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return 'page';
  try {
    const parsed = new URL(raw);
    const path = parsed.pathname === '/' ? '' : truncate(parsed.pathname, 24);
    return `${parsed.hostname.replace(/^www\./, '')}${path}`;
  } catch {
    return truncate(raw, 40);
  }
}

export function describeToolCall(call: AgentStep['toolCall'] | undefined): string {
  if (!call) return 'The agent is waiting for your approval to continue.';
  const args = (call.arguments ?? {}) as Record<string, unknown>;
  const reason = typeof args.reason === 'string' && args.reason.trim() ? args.reason.trim() : '';
  const suffix = reason ? ` — ${truncate(reason, 80)}` : '';

  switch (call.name) {
    case 'set_task_plan':
      return `Create execution plan${suffix}`;
    case 'batch_actions': {
      const count = Array.isArray(args.actions) ? args.actions.length : 0;
      return `Run ${count || 'multiple'} actions in batch${suffix}`;
    }
    case 'click': {
      const label = typeof args.label === 'string' && args.label.trim()
        ? `"${truncate(args.label.trim(), 38)}"`
        : typeof args.ref === 'string'
          ? args.ref
          : 'element';
      return `Click ${label}${suffix}`;
    }
    case 'type': {
      const text = typeof args.text === 'string' ? args.text : '';
      const masked = truncate(text, 24);
      const target = typeof args.label === 'string' && args.label.trim()
        ? `"${truncate(args.label.trim(), 28)}"`
        : typeof args.ref === 'string'
          ? args.ref
          : 'field';
      return `Type "${masked}" into ${target}${suffix}`;
    }
    case 'press': {
      const key = typeof args.key === 'string' ? args.key : 'key';
      const mods = typeof args.modifiers === 'string' && args.modifiers ? `${args.modifiers}+` : '';
      return `Press ${mods}${key}${suffix}`;
    }
    case 'select': {
      const value = typeof args.value === 'string' ? truncate(args.value, 28) : 'option';
      const target = typeof args.ref === 'string' ? args.ref : 'dropdown';
      return `Select "${value}" in ${target}${suffix}`;
    }
    case 'scroll': {
      const dir = typeof args.direction === 'string' ? args.direction : 'down';
      return `Scroll ${dir}${suffix}`;
    }
    case 'navigate':
      return `Navigate to ${formatHostOrUrl(args.url)}${suffix}`;
    case 'wait': {
      const ms = typeof args.ms === 'number' ? args.ms : 1000;
      const until = typeof args.until === 'string' && args.until ? ` for ${truncate(args.until, 32)}` : '';
      return `Wait ${ms >= 1000 ? `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)}s` : `${ms}ms`}${until}`;
    }
    case 'extract':
      return `Extract data from page${suffix}`;
    case 'done':
      return 'Synthesize final answer';
    case 'call_connector': {
      const server = String(args.server ?? 'connector');
      const tool = String(args.tool ?? 'tool');
      return `Call ${server} → ${tool}${suffix}`;
    }
    case 'list_connectors':
      return 'List available MCP connectors';
    case 'confirm_submission':
      return `Confirm uncertain form submission${reason ? ` (${truncate(reason, 60)})` : ''}`;
    case 'open_tab':
      return `Open new tab → ${formatHostOrUrl(args.url)}${suffix}`;
    case 'switch_tab': {
      const tabId = typeof args.tabId === 'number' ? `#${args.tabId}` : 'target tab';
      return `Switch to tab ${tabId}${suffix}`;
    }
    case 'list_tabs':
      return 'Inspect open browser tabs';
    case 'close_tabs': {
      const ids = Array.isArray(args.tabIds) ? args.tabIds.join(', ') : 'selected';
      return `Close tabs (${ids})${suffix}`;
    }
    case 'bookmark_tabs': {
      const folder = typeof args.folderTitle === 'string' && args.folderTitle ? ` in "${truncate(args.folderTitle, 28)}"` : '';
      return `Bookmark tabs${folder}`;
    }
    case 'group_tabs': {
      const title = typeof args.title === 'string' && args.title ? ` "${truncate(args.title, 28)}"` : '';
      return `Group tabs${title}`;
    }
    case 'ungroup_tabs':
      return 'Ungroup selected tabs';
    case 'paste_table':
      return `Paste table data${suffix}`;
    case 'fill_cells':
      return `Fill cells from ${typeof args.startCell === 'string' ? args.startCell : 'A1'}${suffix}`;
    case 'select_cell':
      return `Select cell ${typeof args.cell === 'string' ? args.cell : ''}`;
    case 'set_cell':
      return `Set cell ${typeof args.cell === 'string' ? args.cell : ''} = "${truncate(String(args.value ?? ''), 24)}"`;
    case 'read_cells':
      return `Read cells ${typeof args.range === 'string' ? args.range : ''}`;
    case 'define_sheet_contract': {
      const rows = typeof args.rows === 'number' ? args.rows : 0;
      return `Define sheet schema (${rows} rows)`;
    }
    case 'fill_login_credentials':
      return `Fill saved Vault credentials${suffix}`;
    case 'upload_attachment': {
      const fileId = typeof args.attachmentId === 'string' ? args.attachmentId : 'file';
      return `Upload attached file (${truncate(fileId, 24)})${suffix}`;
    }
    case 'solve_captcha':
      return 'Check verification challenge';
    case 'read_research_notes':
      return 'Read collected research notes';
    case 'record_research_note':
      return `Save research note${suffix}`;
    case 'inspect_csv':
      return 'Inspect downloaded CSV file';
    case 'transform_csv':
      return 'Filter / transform CSV data';
    case 'numbers_read':
      return 'Read Apple Numbers sheet';
    case 'numbers_edit':
      return 'Update Apple Numbers sheet';
    case 'read_downloaded_file':
      return 'Read downloaded file';
    case 'start_subtask':
      return `Start subtask${typeof args.index === 'number' ? ` #${args.index}` : ''}`;
    case 'finish_subtask':
      return `Complete subtask${typeof args.index === 'number' ? ` #${args.index}` : ''}`;
    case 'fail_subtask':
      return `Mark subtask${typeof args.index === 'number' ? ` #${args.index}` : ''} failed`;
    case 'update_task_memory':
      return 'Update working memory';
    default:
      return `Run ${call.name}${suffix}`;
  }
}

export function describeStepHeadline(step: AgentStep): string {
  if (step.toolCall) return describeToolCall(step.toolCall);
  if (step.status === 'running') return 'Thinking through next action…';
  if (step.note) return truncate(step.note, 72);
  return 'Step completed';
}
