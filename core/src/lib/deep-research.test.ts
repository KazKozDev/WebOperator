import { describe, expect, it } from 'vitest';
import { appendResearchSources, dedupeSourceLists, recordResearchNote, researchProgress, researchReportIssue, type ResearchNote } from './deep-research';
import { classifyTask } from './skills';
import { selectAgentTools } from './tools';
import type { A11ySnapshot } from './types';

const quote = 'Median latency measured 28 milliseconds.';
const args = { question: 'What latency was measured?', quote };
const snapshot: A11ySnapshot = {
  url: 'https://example.org/report#results', title: 'Report', textSnippets: [quote], nodes: [],
  viewport: { w: 100, h: 100, scrollX: 0, scrollY: 0 }, domHash: 'a', takenAt: 0,
};

describe('Deep Research', () => {
  it('selects explicit requests and supplies research tools only in this mode', () => {
    for (const goal of ['дипсерч сравни модели', 'deep research: compare models', 'проведи глубокое исследование']) {
      expect(classifyTask(goal)[0]?.id).toBe('deep-research');
    }
    expect(classifyTask('search for an article').map(s => s.id)).not.toContain('deep-research');
    const tools = (deepResearch: boolean) => selectAgentTools({ goal: 'дипсерч', deepResearch }).map(t => t.function.name);
    expect(tools(true)).toEqual(expect.arrayContaining(['open_tab', 'record_research_note', 'read_research_notes']));
    expect(tools(false)).not.toContain('record_research_note');
  });

  it('accepts a passage from the whole page, not only the visible part', () => {
    const notes: ResearchNote[] = [];
    const far = 'The audit covered 41 sites between March and June.';
    const page = { ...snapshot, textSnippets: [], pageText: `Intro\n\n${far.replace(' ', '\n')}\n\nOutro` };
    expect(recordResearchNote(notes, page, { ...args, quote: far })).toBe(1);
    expect(() => recordResearchNote(notes, page, { ...args, quote: 'The audit covered 99 sites.' })).toThrow('not found on this page');
  });

  it('ties notes to observed passages and recovers earlier citations after serialization', () => {
    const notes: ResearchNote[] = [];
    expect(() => recordResearchNote(notes, snapshot, { ...args, quote: 'A fabricated measurement.' })).toThrow();
    expect(recordResearchNote(notes, snapshot, args)).toBe(1);
    expect(recordResearchNote(notes, snapshot, args)).toBe(1);
    expect(recordResearchNote(notes, snapshot, { ...args, question: 'Another question' })).toBe(2);
    expect(researchReportIssue('Claim [S1] [S2]', notes)).toBeTruthy();
    for (let i = 1; i <= 7; i++) recordResearchNote(notes, { ...snapshot, url: 'https://example.net/p/' + i }, args);
    const restored = JSON.parse(JSON.stringify(notes));
    expect(researchProgress(restored, 1)).toContain('"id":"S1"');
    expect(researchReportIssue('Results [S1] [S3]', restored)).toBeUndefined();
    expect(researchReportIssue('Results [S1] [S3] [S99]', restored)).toBeTruthy();
    expect(appendResearchSources('Results [S1] [S3]', restored)).toContain('[S1] https://example.org/report');
  });
});

describe('research source list', () => {
  const first = 'https://example.org/report';
  const second = 'https://example.net/study';
  const notes = [first, second, first].map(url => ({ ...args, url }));

  it('collapses duplicate model bibliographies but preserves different ones', () => {
    const sources = `### Источники\n- ${first}\n- ${second}`;
    expect(dedupeSourceLists(`Ответ\n\n${sources}\n\n${sources}`)).toBe(`Ответ\n\n${sources}`);
    const different = `Ответ\n\n${sources}\n\n**Sources:**\n- ${second}`;
    expect(dedupeSourceLists(different)).toBe(different);
  });

  it('keeps model sources and adds only missing pages once', () => {
    const summary = `Findings [S1] [S2] [S3] [S1]\n\n**Источники:**\n- [S1] [Report](${first}#data)`;
    const result = appendResearchSources(summary, notes);
    expect(result.split(first)).toHaveLength(2);
    expect(result).toContain('[S2] ' + second);
    expect(result).toContain('Findings [S1] [S2] [S3] [S1]');
    expect(appendResearchSources(result, notes)).toBe(result);
  });

  it('groups citations from one page and distinguishes similar URLs', () => {
    const summary = `Results [S1] [S3]\n\nSee ${first}-archive`;
    expect(appendResearchSources(summary, notes)).toBe(summary + '\n\n[S1] [S3] ' + first);
  });

  it('does not repeat a complete list supplied by the model', () => {
    const summary = `Results [S1] [S2]\n\n## Sources\n1. [S1] ${first}\n2. [S2] ${second}`;
    expect(appendResearchSources(summary, notes)).toBe(summary);
  });
});
