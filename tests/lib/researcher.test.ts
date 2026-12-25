import { describe, expect, it } from 'vitest';
import { SUGGESTED_QUESTIONS, answerQuestion } from '../../src/lib/researcher.js';

describe('archive researcher', () => {
  it('answers every suggested question with grounded content', () => {
    for (const question of SUGGESTED_QUESTIONS) {
      const answer = answerQuestion(question);
      expect(answer.title.length).toBeGreaterThan(0);
      expect(answer.brief.length).toBeGreaterThan(0);
      expect(answer.lead.length).toBeGreaterThan(0);
      expect(answer.interpretation.startsWith('Interpretation:')).toBe(true);
      expect(Array.isArray(answer.verified)).toBe(true);
      expect(answer.followUps.length).toBe(3);
    }
  });

  it('detects a comparison question', () => {
    const answer = answerQuestion('Compare Apple and Nokia');
    expect(answer.scope).toBe('compare');
    expect(answer.title).toContain('Apple');
    expect(answer.title).toContain('Nokia');
    expect(answer.verified.length).toBeGreaterThan(0);
  });

  it('marks a what-if answer as a hypothesis', () => {
    const answer = answerQuestion('What if Blockbuster had bought Netflix?');
    expect(answer.scope).toBe('brand');
    expect(answer.hypothesis).toBeTruthy();
    expect(answer.title.toLowerCase()).toContain('hypothetical');
  });

  it('explains a failure with archive facts', () => {
    const answer = answerQuestion('Why did Kodak fall behind in digital photography?');
    expect(answer.title.toLowerCase()).toContain('kodak');
    expect(answer.verified.length).toBeGreaterThan(0);
    expect(answer.sources.length).toBeGreaterThan(0);
  });

  it('answers a founder question with a founder scope', () => {
    const answer = answerQuestion('Who founded Toyota, and how did it begin?');
    expect(['founder', 'brand']).toContain(answer.scope);
    expect(answer.lead.length).toBeGreaterThan(0);
  });

  it('falls back to related archive records for an unknown question', () => {
    const answer = answerQuestion('zzzz qqqq xxxx');
    expect(answer.scope).toBe('archive');
    expect(answer.title).toBe('Related records in the archive');
    expect(answer.followUps.length).toBeGreaterThan(0);
  });
});
