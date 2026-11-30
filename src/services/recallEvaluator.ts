import type {
  DiffSegment, EvaluationResult, GameMode, GameSessionSummary, GradedRecallResult,
  RecallAttempt, RecallChallengeCard, RecallGrade, RecallReason,
} from '../types/game.ts';

const negations = /\b(?:no|not|never|none|neither|nor|without|cannot|non(?=-)|\w+n't)\b/g;
const numbers = /\p{N}+(?:[.,]\p{N}+)?/gu;
const symbols = /[^\p{L}\p{M}\p{N}\s]/gu;
const word = /^\p{L}[\p{L}\p{M}]*$/u;

/**
 * Normalizes text for comparison by trimming, lowercasing,
 * converting multiple spaces to a single space, and normalizing quotes.
 */
function normalizeText(text: string): string {
  const normalized = text.normalize('NFC')
    .trim()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/−/g, '-')
    .replace(/>=/g, '≥')
    .replace(/<=/g, '≤')
    .replace(/!=/g, '≠')
    .replace(/\s+/g, ' ');

  // A sentence-ending period is optional for ordinary words. Keep technical punctuation.
  if (/^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*\.?$/u.test(normalized)) {
    return normalized.toLowerCase().replace(/\.$/, '');
  }

  // Keep whitespace between adjacent operators, where it can distinguish tokens.
  return normalized
    .replace(/(?<=[\p{L}\p{M}\p{N})\]]) +(?=[<>=≤≥≠+*/^×÷-])/gu, '')
    .replace(/(?<=[<>=≤≥≠+*/^×÷-]) +(?=[\p{L}\p{M}\p{N}(]|\[)/gu, '');
}

function looksLikeTypo(expected: string, actual: string): boolean {
  const expectedWords = expected.split(' ');
  const actualWords = actual.split(' ');
  if (expectedWords.length !== actualWords.length) return false;

  const differences = expectedWords.flatMap((term, index) =>
    term === actualWords[index] ? [] : [[term, actualWords[index]]]
  );
  if (differences.length !== 1) return false;

  const [target, response] = differences[0];
  if (!word.test(target) || !word.test(response)) return false;
  const a = [...target];
  const b = [...response];
  if (Math.min(a.length, b.length) < 5 || a[0] !== b[0] || a.at(-1) !== b.at(-1)) return false;

  // Accept one internal omission, insertion, or adjacent transposition. Substituting
  // letters can produce a different valid term, so similarity alone earns no credit.
  const firstDifference = a.findIndex((letter, index) => letter !== b[index]);
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (longer.length === shorter.length + 1) {
    return shorter.slice(firstDifference).join('') === longer.slice(firstDifference + 1).join('');
  }
  return a.length === b.length &&
    a[firstDifference] === b[firstDifference + 1] &&
    a[firstDifference + 1] === b[firstDifference] &&
    a.slice(firstDifference + 2).join('') === b.slice(firstDifference + 2).join('');
}

/**
 * Builds character-level diff segments showing what matched,
 * what was missing, or what was inserted.
 */
export function generateDiffSegments(expected: string, actual: string): DiffSegment[] {
  if (expected === actual) {
    return [{ type: 'match', value: actual }];
  }

  const segments: DiffSegment[] = [];
  const wordsExpected = expected.split(' ');
  const wordsActual = actual.split(' ');

  // Word-level diff for cleaner readability when multiple words exist
  if (wordsExpected.length > 1 || wordsActual.length > 1) {
    const maxWords = Math.max(wordsExpected.length, wordsActual.length);
    for (let i = 0; i < maxWords; i++) {
      const exp = wordsExpected[i];
      const act = wordsActual[i];

      if (exp && act) {
        if (exp === act) {
          segments.push({ type: 'match', value: act + (i < maxWords - 1 ? ' ' : '') });
        } else {
          segments.push({ type: 'substitute', value: act + (i < maxWords - 1 ? ' ' : '') });
        }
      } else if (exp && !act) {
        segments.push({ type: 'delete', value: `[missing: ${exp}] ` });
      } else if (!exp && act) {
        segments.push({ type: 'insert', value: `+${act} ` });
      }
    }
    return segments;
  }

  // Character-level diff for single-word terms
  let i = 0;
  let j = 0;
  while (i < expected.length || j < actual.length) {
    if (i < expected.length && j < actual.length && expected[i] === actual[j]) {
      let matchRun = '';
      while (i < expected.length && j < actual.length && expected[i] === actual[j]) {
        matchRun += actual[j];
        i++;
        j++;
      }
      segments.push({ type: 'match', value: matchRun });
    } else if (j < actual.length && (i >= expected.length || expected[i] !== actual[j])) {
      let insertRun = '';
      while (j < actual.length && (i >= expected.length || expected[i] !== actual[j])) {
        insertRun += actual[j];
        j++;
      }
      segments.push({ type: 'insert', value: insertRun });
    } else if (i < expected.length) {
      let delRun = '';
      while (i < expected.length && (j >= actual.length || expected[i] !== actual[j])) {
        delRun += expected[i];
        i++;
      }
      segments.push({ type: 'delete', value: `(${delRun})` });
    }
  }

  return segments;
}

/**
 * Evaluates a user's answer against the target expected term.
 * Supports both typed 'code' recall and spoken 'voice' recall.
 */
export function evaluateRecallAnswer(
  expected: string,
  userResponse: string,
  mode: GameMode
): GradedRecallResult {
  const normExpected = normalizeText(expected);
  const normActual = normalizeText(userResponse);

  const reason = getRecallReason(normExpected, normActual);
  const grade = reason === 'match' ? 'correct' : reason === 'spelling' ? 'partial' : 'missed';
  const credit = creditByGrade[grade];

  return {
    grade,
    reason,
    accuracyPercentage: credit * 100,
    normalizedExpected: normExpected,
    normalizedActual: normActual,
    diffSegments: generateDiffSegments(normExpected, normActual),
    feedbackMessage: recallFeedback[reason],
    xpAwarded: (mode === 'voice' ? 60 : 50) * credit,
  };
}

const creditByGrade: Record<RecallGrade, number> = { correct: 1, partial: 0.5, missed: 0 };

const recallFeedback: Record<RecallReason, string> = {
  match: 'Your answer matches the expected term.',
  spelling: 'A small spelling difference earned partial credit. Check the highlighted text.',
  blank: 'No answer was submitted.',
  negation: 'Check the negation in your answer against the expected term.',
  number: 'Check the numbers in your answer against the expected term.',
  symbol: 'Check the operators or symbols in your answer against the expected term.',
  mismatch: 'Compare your answer with the expected term.',
};

function getRecallReason(expected: string, actual: string): RecallReason {
  if (!actual) return 'blank';
  if (expected === actual) return 'match';
  if (expected.toLowerCase().match(negations)?.join(' ') !== actual.toLowerCase().match(negations)?.join(' ')) {
    return 'negation';
  }
  const expectedNumbers = expected.match(numbers);
  if (expectedNumbers?.join(' ') !== actual.match(numbers)?.join(' ')) return 'number';
  const expectedSymbols = expected.match(symbols);
  if (expectedSymbols?.join('') !== actual.match(symbols)?.join('')) return 'symbol';
  if (!expectedSymbols && !expectedNumbers && looksLikeTypo(expected, actual)) return 'spelling';
  return 'mismatch';
}

export function getRecallGrade(evaluation: EvaluationResult): RecallGrade {
  if ('grade' in evaluation) return evaluation.grade;
  // Match the badge used when the session was saved.
  if (evaluation.isExact) return 'correct';
  return evaluation.isCorrect ? 'partial' : 'missed';
}

export function getRecallCredit(evaluation: EvaluationResult): number {
  return 'grade' in evaluation ? creditByGrade[evaluation.grade] : Number(evaluation.isCorrect);
}

export function getReviewAttempts(attempts: RecallAttempt[]): RecallAttempt[] {
  return attempts.filter(({ evaluation }) => getRecallGrade(evaluation) !== 'correct');
}

export function summarizeRecallAttempts(attempts: RecallAttempt[]) {
  let correctCount = 0;
  let partialCount = 0;
  let totalXp = 0;
  let credit = 0;
  const missedCards: RecallChallengeCard[] = [];
  for (const { card, evaluation } of attempts) {
    const grade = getRecallGrade(evaluation);
    if (grade === 'correct') correctCount++;
    else if (grade === 'partial') partialCount++;
    else missedCards.push(card);
    totalXp += evaluation.xpAwarded;
    credit += getRecallCredit(evaluation);
  }
  return {
    totalCards: attempts.length,
    correctCount,
    partialCount,
    accuracyPercentage: attempts.length ? Math.round(credit / attempts.length * 100) : 0,
    totalXp,
    attempts,
    missedCards,
  };
}

export function getSessionRecallCredit({ correctCount, partialCount = 0 }: GameSessionSummary): number {
  return correctCount + partialCount * creditByGrade.partial;
}

export function getConcealedRecallPrompt(card: Pick<RecallChallengeCard, 'prompt' | 'term'>): string {
  const compact = (text: string) => normalizeText(text).toLowerCase().replace(/\s+/g, '');
  const target = compact(card.term);
  return target && !compact(card.prompt).includes(target)
    ? card.prompt
    : 'Recall the term you just studied.';
}
