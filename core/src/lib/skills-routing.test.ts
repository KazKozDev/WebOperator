import { describe, expect, it } from 'vitest';
import { classifyTask, MAX_AUTO_SKILLS } from './skills';

const ids = (goal: string) => classifyTask(goal).map((c) => c.id);

describe('skill routing', () => {
  it('never injects more than MAX_AUTO_SKILLS playbooks', () => {
    const goals = [
      'найди цены на ноутбуки и собери в гугл таблицы',
      'сравни цены на iphone 15 в трёх магазинах',
      'открой три вкладки и сравни информацию',
      'проверь почту и заполни форму регистрации',
      'глубокое исследование рынка электромобилей',
    ];
    for (const goal of goals) {
      expect(ids(goal).length).toBeLessThanOrEqual(MAX_AUTO_SKILLS);
    }
  });

  it('does not match a keyword in the middle of another word', () => {
    // "форма" used to match "ин-ФОРМА-цию", pulling form-filler into research goals.
    expect(ids('проверь информацию о дате релиза')).not.toContain('form-filler');
    expect(ids('погугли информацию о новых релизах и сравни источники')).not.toContain('form-filler');
    expect(ids('открой три вкладки и сравни информацию')).not.toContain('form-filler');
  });

  it('does not route documentation or downloads to the form filler', () => {
    expect(ids('найди в документации react как работает useEffect')).not.toContain('form-filler');
    expect(ids('download the annual report document')).not.toContain('form-filler');
    expect(ids('заполни pdf форму заявления')).toContain('form-filler');
  });

  it('still matches inflected forms of a keyword', () => {
    expect(ids('заполни анкету на сайте')).toContain('form-filler');
    expect(ids('searching for benchmark results')).toContain('researcher');
  });

  it('requires a short keyword to be the whole word', () => {
    for (const goal of ['найди полезные статьи про rust', 'узнай когда полет в Берлин']) {
      expect(ids(goal)).not.toContain('form-filler');
    }
    expect(ids('check the data format of the export')).not.toContain('form-filler');
    expect(ids('какие поля обязательны в этой форме')).toContain('form-filler');
  });

  it('ranks keyword hits above semantic matches', () => {
    const results = classifyTask('проверь входящие письма в gmail');
    expect(results[0].id).toBe('emailer');
    expect(results[0].score).toBeGreaterThan(0.55);
  });

  it('ranks a multi-word hit above a single common verb', () => {
    const results = classifyTask('найди цены на ноутбуки и собери в гугл таблицы');
    expect(results[0].id).toBe('google-sheets');
  });

  it('routes site-scoped and claim-verification goals to consolidated researcher', () => {
    expect(ids('найди в документации react как работает useEffect')).toContain('researcher');
    expect(ids('правда ли что компания X закрыла офис в Берлине')).toContain('researcher');
    expect(ids('is it true that the CEO resigned last week')).toContain('researcher');
  });

  it('prioritizes deep-research over general researcher when explicitly requested', () => {
    const results = classifyTask('сделай глубокое исследование и сравни источники');
    expect(results[0].id).toBe('deep-research');
    expect(results.map((r) => r.id)).not.toContain('researcher');
  });

  it('keeps the better-scoring skill of a conflicting pair', () => {
    const custom = [
      {
        id: 'fixture-checker',
        name: 'Fixture Checker',
        summary: 'Verify a single claim against its primary source',
        risk: 'safe' as const,
        domains: ['*'],
        keywords: ['верификация факта', 'проверка первоисточника'],
        conflictsWith: ['researcher'],
        prompt: '[SKILL: fixture-checker] Find the primary source.',
        isCustom: true,
        enabled: true,
        createdAt: Date.now(),
      },
    ];

    const results = classifyTask('верификация факта и проверка первоисточника статьи', custom);
    expect(results.map((r) => r.id)).toContain('fixture-checker');
    expect(results.map((r) => r.id)).not.toContain('researcher');
  });
});
