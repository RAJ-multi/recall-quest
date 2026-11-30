import { describe, expect, it } from 'vitest';
import type { GameMode, GameSessionSummary, RecallAttempt, RecallChallengeCard } from '../types/game.ts';
import { computeOverallAnalytics } from './analyticsCalculator.ts';
import { HeuristicRuleBasedCoach } from './memoryCoachService.ts';
import {
  evaluateRecallAnswer, getConcealedRecallPrompt, getRecallGrade, getReviewAttempts, summarizeRecallAttempts,
} from './recallEvaluator.ts';
import { calculateSrsGrade } from './srsScheduler.ts';

const card: RecallChallengeCard = {
  id: 'card', examId: 'exam', examTitle: 'Revision', subject: 'Study skills',
  topicId: 'topic', topicTitle: 'Spaced repetition', term: 'Spaced repetition',
  prompt: 'Recall the study technique.',
};

const now = '2026-11-30T12:00:00.000Z';

function attempt(response: string, mode: GameMode, index = 0): RecallAttempt {
  const id = `card-${index}`;
  return {
    cardId: id, card: { ...card, id }, expectedTerm: card.term, userResponse: response, mode,
    evaluation: evaluateRecallAnswer(card.term, response, mode), timeSpentMs: 5000, timestamp: now,
  };
}

describe.each(['code', 'voice'] as const)('%s recall grading', (mode) => {
  it.each([
    ['x > 0', 'x < 0', 'symbol'],
    ['x ≥ 0', 'x > 0', 'symbol'],
    ['C++', 'C', 'symbol'],
    ['C++', 'C + +', 'mismatch'],
    ['temperature -2', 'temperature 2', 'symbol'],
    ['2.5 seconds', '25 seconds', 'number'],
    ['is divisible by two', 'is not divisible by two', 'negation'],
    ['does work', 'doesn’t work', 'negation'],
    ['increases blood pressure', 'decreases blood pressure', 'mismatch'],
    ['mitosis', 'meiosis', 'mismatch'],
    ['Spaced repetition', '  ', 'blank'],
  ])('gives no credit for %s → %s', (expected, response, reason) => {
    expect(evaluateRecallAnswer(expected, response, mode)).toMatchObject({
      grade: 'missed', reason, accuracyPercentage: 0, xpAwarded: 0,
    });
  });

  it('gives full credit for formatting, equivalent operator notation and Unicode matches', () => {
    for (const [expected, response] of [
      ['Spaced repetition.', '  spaced   repetition '],
      ['x ≥ 0', 'x>=0'],
      ['東京', '東京'],
      ['Café', 'Cafe\u0301'],
    ]) {
      expect(evaluateRecallAnswer(expected, response, mode)).toMatchObject({
        grade: 'correct', reason: 'match', accuracyPercentage: 100, xpAwarded: mode === 'code' ? 50 : 60,
      });
    }
  });

  it('gives half credit for an internal typo and sends a distinct SRS grade', () => {
    const result = evaluateRecallAnswer('spaced repetition', 'spaced repetiton', mode);
    expect(result).toMatchObject({
      grade: 'partial', reason: 'spelling', accuracyPercentage: 50, xpAwarded: mode === 'code' ? 25 : 30,
    });
    expect(calculateSrsGrade(result, 5000)).toBe(3);
    expect(calculateSrsGrade(evaluateRecallAnswer('x > 0', 'x < 0', mode), 5000)).toBe(1);
    expect(calculateSrsGrade(evaluateRecallAnswer('x > 0', '', mode), 5000)).toBe(0);
  });

  it('shares the same accuracy and grades between the session, replay, progress and coach', () => {
    const responses = [
      'Spaced repetition', 'Spaced repetition', 'Spaced repetition', 'Spaced repetition',
      'Spaced repetiton', 'Spcaed repetition', 'Spaced repetittion', '', 'another technique', 'different concept',
    ];
    const summary: GameSessionSummary = {
      sessionId: 'session', mode, examId: card.examId, examTitle: card.examTitle, subject: card.subject,
      startedAt: now, endedAt: now, ...summarizeRecallAttempts(responses.map((response, index) => attempt(response, mode, index))),
    };
    expect(summary).toMatchObject({ correctCount: 4, partialCount: 3, accuracyPercentage: 55 });
    expect(summary.missedCards.map(({ id }) => id)).toEqual(['card-7', 'card-8', 'card-9']);
    expect(getReviewAttempts(summary.attempts).map(({ cardId }) => cardId)).toEqual([
      'card-4', 'card-5', 'card-6', 'card-7', 'card-8', 'card-9',
    ]);
    const analytics = computeOverallAnalytics([summary], []);
    expect(analytics.overallAccuracyPercentage).toBe(55);
    expect(analytics.conceptsMasteredCount).toBe(0);
    const { lessons } = new HeuristicRuleBasedCoach().analyzeSession(summary);
    expect(lessons.map(({ attempt: item }) => item.cardId)).toEqual(['card-7', 'card-8', 'card-9']);
    expect(lessons.every(({ attempt: item }) => getRecallGrade(item.evaluation) === 'missed')).toBe(true);
  });
});

it('conservatively reports old red and yellow grades without recalculating saved credit', () => {
  const { grade: _grade, reason: _reason, ...details } = evaluateRecallAnswer(card.term, 'spaced repetiton', 'code');
  const legacy = { ...details, isCorrect: true, isExact: false, isPartial: true, accuracyPercentage: 94, xpAwarded: 40 };
  expect(getRecallGrade(legacy)).toBe('partial');
  expect(getRecallGrade({ ...legacy, isCorrect: false })).toBe('missed');
  expect(calculateSrsGrade(legacy, 5000)).toBe(4);
});

it('uses a neutral cue for a generated or saved prompt containing the answer', () => {
  expect(getConcealedRecallPrompt(card)).toBe(card.prompt);
  expect(getConcealedRecallPrompt({ ...card, prompt: 'Review SPACED   REPETITION (memory)' })).toBe('Recall the term you just studied.');
  expect(getConcealedRecallPrompt({ ...card, term: 'x ≥ 0', prompt: 'Recall x>=0' })).toBe('Recall the term you just studied.');
});
