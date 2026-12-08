import type { AgentPlan, PlanStep } from './types';

export const PLAN_MIN_STEPS = 2;
export const PLAN_MAX_STEPS = 5;

export function isValidPlanStepCount(count: number): boolean {
  return count >= PLAN_MIN_STEPS && count <= PLAN_MAX_STEPS;
}

const STEP_PREFIX = /^\s*(?:[-*•]\s*)?(?:\[[ xX]\]\s*)?(?:step\s*)?(?:\d+[.):]\s*)?/i;

/**
 * Models send the plan as a JSON array, as unnumbered lines, or as "1. a 2. b" on one line, even
 * though the tool asks for numbered lines. Rejecting those formats costs a whole model call each,
 * so they are normalised into the numbered form instead, and a plan of the wrong length is
 * trimmed or topped up rather than bounced.
 */
export function normalizePlanText(raw: unknown): string {
  let items: string[];
  if (Array.isArray(raw)) items = raw.map((item) => String(item ?? ''));
  else {
    const text = String(raw ?? '');
    items = text.split(/\n|;/).flatMap((line) => line.split(/\s+(?=\d+[.)]\s)/));
  }
  items = items.map((item) => item.replace(STEP_PREFIX, '').trim()).filter(Boolean);
  if (items.length === 1) items.push('Verify the result and finish');
  if (items.length > PLAN_MAX_STEPS) items = [...items.slice(0, PLAN_MAX_STEPS - 1), items[items.length - 1]];
  return items.map((item, i) => `${i + 1}. ${item}`).join('\n');
}

export function parsePlanSteps(thinkingText: string, goal: string): AgentPlan {
  const steps: PlanStep[] = [];
  const lines = thinkingText.split(/\n/);

  for (const line of lines) {
    const match = line.match(/^\s*(?:[-*]\s*)?(?:\[[ xX]\]\s*)?(?:step\s*)?(\d+)[.):]\s+(.+)/i);
    if (match) {
      steps.push({
        index: parseInt(match[1], 10),
        description: cleanPlanDescription(match[2]),
        status: 'pending',
      });
    }
  }

  if (steps.length === 0) {
    const alt = thinkingText.match(/plan[:\s]*([\s\S]*?)(?:\n\s*\n|$)/i)?.at(1);
    if (alt) {
      const altLines = alt.split(/[\n;]+/).filter(Boolean);
      for (let i = 0; i < altLines.length; i++) {
        const cleaned = cleanPlanDescription(altLines[i].replace(/^\s*(?:[-*]\s*)?(?:\[[ xX]\]\s*)?(?:step\s*)?\d+[.):]\s*/i, ''));
        if (cleaned) {
          steps.push({ index: i + 1, description: cleaned, status: 'pending' });
        }
      }
    }
  }

  return {
    goal,
    steps: steps.map((step, index) => ({
      ...step,
      status: index === 0 ? 'active' : step.status,
    })),
    currentStep: 0,
    createdAt: Date.now(),
  };
}

export function hasStructuredPlan(plan: AgentPlan): boolean {
  return plan.steps.length > 0;
}

export function advancePlan(plan: AgentPlan): AgentPlan {
  if (plan.steps[plan.currentStep]) {
    plan.steps[plan.currentStep].status = 'done';
  }

  const nextIndex = plan.steps.findIndex((step) => step.status === 'pending' || step.status === 'failed');
  if (nextIndex >= 0) {
    plan.currentStep = nextIndex;
    plan.steps[nextIndex].status = 'active';
  }
  return plan;
}

export function completePlan(plan: AgentPlan): AgentPlan {
  for (const step of plan.steps) {
    if (step.status !== 'failed') step.status = 'done';
  }
  plan.currentStep = Math.max(0, plan.steps.length - 1);
  return plan;
}

export function shouldAdvancePlanAfterTool(plan: AgentPlan, toolName: string): boolean {
  const activeStep = plan.steps[plan.currentStep];
  if (!activeStep) return false;

  const text = activeStep.description.toLowerCase();

  if (toolName === 'extract' || toolName === 'read_cells') {
    return hasAny(text, ['extract', 'collect', 'read', 'capture', 'verify', 'check', 'find', 'identify', 'locate', 'получ', 'извлек', 'собер', 'провер', 'найд']);
  }

  if (
    toolName === 'fill_cells' ||
    toolName === 'paste_table' ||
    toolName === 'set_cell' ||
    toolName === 'fill_login_credentials'
  ) {
    return hasAny(text, ['fill', 'write', 'enter', 'paste', 'login', 'sign in', 'заполн', 'введ', 'встав', 'логин', 'войти']);
  }

  if (toolName === 'navigate') {
    return hasAny(text, ['open', 'go', 'navigate', 'visit', 'перей', 'открой', 'зайди']);
  }

  if (toolName === 'click') {
    return hasAny(text, ['click', 'open', 'select', 'choose', 'submit', 'search', 'нажм', 'клик', 'открой', 'выбер', 'поиск']);
  }

  if (toolName === 'type' || toolName === 'press') {
    return hasAny(text, ['type', 'enter', 'submit', 'search', 'fill', 'write', 'введ', 'нажм', 'поиск', 'заполн']);
  }

  return false;
}

function hasAny(text: string, needles: string[]): boolean {
  return needles.some((needle) => text.includes(needle));
}

function cleanPlanDescription(text: string): string {
  return text
    .replace(/\s*[-–—]\s*(?:verify|verification|check|success criteria)\s*:\s*.+$/i, '')
    .trim();
}

export function markPlanStepFailed(plan: AgentPlan): AgentPlan {
  const activeStep = plan.steps.find((s) => s.status === 'active');
  if (activeStep) {
    activeStep.status = 'failed';
  }
  return plan;
}

export function planContext(plan: AgentPlan): string {
  if (plan.steps.length === 0) return '';

  const lines: string[] = ['[PLAN]'];
  for (const step of plan.steps) {
    const marker = step.status === 'done' ? '✓' : step.status === 'active' ? '▶' : step.status === 'failed' ? '✗' : '○';
    lines.push(`  ${marker} ${step.index}. ${step.description}`);
  }

  const remaining = plan.steps.filter((s) => s.status === 'pending' || s.status === 'active');
  if (remaining.length > 0) {
    lines.push(`\nCurrent step: ${remaining[0].description}`);
  }

  return lines.join('\n');
}

