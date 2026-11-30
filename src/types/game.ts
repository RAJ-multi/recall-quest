export type GameMode = 'code' | 'voice';

export type GameSessionState = 'setup' | 'memorizing' | 'recalling' | 'evaluating' | 'summary';

export interface RecallChallengeCard {
  id: string;
  examId: string;
  examTitle: string;
  subject: string;
  topicId: string;
  topicTitle: string;
  prompt: string;
  term: string;
  contextNotes?: string;
  keyPoints?: string[];
}

export type DiffType = 'match' | 'insert' | 'delete' | 'substitute';

export interface DiffSegment {
  type: DiffType;
  value: string;
}

export type RecallGrade = 'correct' | 'partial' | 'missed';
export type RecallReason = 'match' | 'spelling' | 'blank' | 'negation' | 'number' | 'symbol' | 'mismatch';

interface EvaluationDetails {
  accuracyPercentage: number;
  normalizedExpected: string;
  normalizedActual: string;
  diffSegments: DiffSegment[];
  feedbackMessage: string;
  xpAwarded: number;
}

export type GradedRecallResult = EvaluationDetails & { grade: RecallGrade; reason: RecallReason };

// Sessions saved before grade and reason were recorded.
export type EvaluationResult = GradedRecallResult | (EvaluationDetails & {
  isCorrect: boolean;
  isExact: boolean;
  isPartial: boolean;
});

export interface RecallAttempt {
  cardId: string;
  card: RecallChallengeCard;
  expectedTerm: string;
  userResponse: string;
  mode: GameMode;
  evaluation: EvaluationResult;
  timeSpentMs: number;
  timestamp: string;
}

export interface GameSessionSummary {
  sessionId: string;
  mode: GameMode;
  examId: string;
  examTitle: string;
  subject: string;
  topicId?: string;
  topicTitle?: string;
  startedAt: string;
  endedAt: string;
  totalCards: number;
  correctCount: number;
  partialCount?: number;
  accuracyPercentage: number;
  totalXp: number;
  attempts: RecallAttempt[];
  missedCards: RecallChallengeCard[];
}

export interface CoachLessonDraft {
  attemptRef: string;
  explanation: string;
  example: string;
  mnemonic: string;
  question: string;
  supportQuote: string;
}

export interface MemoryCoachLesson {
  attemptRef: string;
  attempt: RecallAttempt;
  explanation: string;
  example: string;
  mnemonic: string;
  challenge: { question: string; kind: 'follow-up' | 'retry'; source: 'ai' | 'rule-based' };
  revisionReason: string;
  source: 'ai' | 'rule-based' | 'mixed';
}

export type MemoryCoachInferenceSource = 'on_device' | 'in_cloud';

export type MemoryCoachResponse = { lessons: MemoryCoachLesson[]; statusMessage: string } & (
  | {
      provider: 'rule-based-engine';
      inferenceSource?: never;
    }
  | {
      provider: 'firebase-ai-logic';
      inferenceSource?: MemoryCoachInferenceSource;
    }
);

export type SpeechRecognitionStatus = 'unsupported' | 'idle' | 'listening' | 'processing' | 'error';

export type SpeechErrorType =
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'aborted'
  | 'unsupported'
  | 'unknown';

export interface SpeechRecognitionResultState {
  transcript: string;
  interimTranscript: string;
  isFinal: boolean;
  status: SpeechRecognitionStatus;
  error?: {
    type: SpeechErrorType;
    message: string;
  };
}

