import type { EvaluationResult, DiffSegment, GameMode } from '../types/game.ts';

/**
 * Normalizes text for comparison by trimming, lowercasing,
 * converting multiple spaces to a single space, and normalizing quotes.
 */
export function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\w\s-]/g, '') // remove trailing punctuation like commas, periods, parens
    .replace(/\s+/g, ' ');
}

/**
 * Calculates the Levenshtein distance between two normalized strings.
 */
export function calculateLevenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  // Use single-row dynamic programming for memory efficiency
  let prevRow = new Array<number>(n + 1);
  let currRow = new Array<number>(n + 1);

  for (let j = 0; j <= n; j++) {
    prevRow[j] = j;
  }

  for (let i = 1; i <= m; i++) {
    currRow[0] = i;
    const charA = a[i - 1];

    for (let j = 1; j <= n; j++) {
      const charB = b[j - 1];
      const cost = charA === charB ? 0 : 1;
      currRow[j] = Math.min(
        prevRow[j] + 1, // deletion
        currRow[j - 1] + 1, // insertion
        prevRow[j - 1] + cost // substitution
      );
    }

    // Swap rows
    const temp = prevRow;
    prevRow = currRow;
    currRow = temp;
  }

  return prevRow[n];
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
): EvaluationResult {
  const normExpected = normalizeText(expected);
  const normActual = normalizeText(userResponse);

  if (!normActual) {
    return {
      isCorrect: false,
      isExact: false,
      isPartial: false,
      accuracyPercentage: 0,
      normalizedExpected: normExpected,
      normalizedActual: '',
      diffSegments: [{ type: 'delete', value: expected }],
      feedbackMessage: 'No response submitted. The correct concept was concealed.',
      xpAwarded: 5,
    };
  }

  if (normExpected === normActual) {
    return {
      isCorrect: true,
      isExact: true,
      isPartial: false,
      accuracyPercentage: 100,
      normalizedExpected: normExpected,
      normalizedActual: normActual,
      diffSegments: [{ type: 'match', value: userResponse }],
      feedbackMessage:
        mode === 'voice'
          ? 'Spot-on vocal retrieval! Crisp pronunciation and exact recall.'
          : 'Flawless recall! Exact synaptic match.',
      xpAwarded: mode === 'voice' ? 60 : 50,
    };
  }

  const distance = calculateLevenshteinDistance(normExpected, normActual);
  const maxLen = Math.max(normExpected.length, normActual.length);
  const similarity = Math.max(0, Math.round((1 - distance / maxLen) * 100));

  const diffSegments = generateDiffSegments(normExpected, normActual);

  // Mode thresholds: voice recognition allows a slightly higher phonetic margin of error
  const correctThreshold = mode === 'voice' ? 75 : 85;
  const partialThreshold = mode === 'voice' ? 60 : 70;

  if (similarity >= correctThreshold) {
    return {
      isCorrect: true,
      isExact: false,
      isPartial: true,
      accuracyPercentage: similarity,
      normalizedExpected: normExpected,
      normalizedActual: normActual,
      diffSegments,
      feedbackMessage:
        mode === 'voice'
          ? `High phonetic match (${similarity}%). Minor speech recognition variance accepted.`
          : `Great recall (${similarity}% match)! Slight typo, but core concept recognized.`,
      xpAwarded: 40,
    };
  }

  if (similarity >= partialThreshold) {
    return {
      isCorrect: false,
      isExact: false,
      isPartial: true,
      accuracyPercentage: similarity,
      normalizedExpected: normExpected,
      normalizedActual: normActual,
      diffSegments,
      feedbackMessage: `Close attempt (${similarity}% match). Check highlighted differences.`,
      xpAwarded: 20,
    };
  }

  return {
    isCorrect: false,
    isExact: false,
    isPartial: false,
    accuracyPercentage: similarity,
    normalizedExpected: normExpected,
    normalizedActual: normActual,
    diffSegments,
    feedbackMessage: `Incorrect. Expected: "${expected}"`,
    xpAwarded: 10,
  };
}

