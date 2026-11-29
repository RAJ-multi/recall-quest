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

export interface EvaluationResult {
  isCorrect: boolean;
  isExact: boolean;
  isPartial: boolean;
  accuracyPercentage: number;
  normalizedExpected: string;
  normalizedActual: string;
  diffSegments: DiffSegment[];
  feedbackMessage: string;
  xpAwarded: number;
}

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
  accuracyPercentage: number;
  totalXp: number;
  attempts: RecallAttempt[];
  missedCards: RecallChallengeCard[];
}

export interface MnemonicTechnique {
  technique: 'acronym' | 'loci' | 'chunking' | 'phonetic' | 'association';
  name: string;
  description: string;
  appliedExample: string;
}

export interface AiMemoryCoachInsight {
  patternSummary: string;
  recurringMistakes: string[];
  suggestedTechniques: MnemonicTechnique[];
  recommendedNextStep: string;
}

export type MemoryCoachInferenceSource = 'on_device' | 'in_cloud';

export type MemoryCoachResponse =
  | {
      provider: 'rule-based-engine';
      insight: AiMemoryCoachInsight;
      statusMessage: string;
      inferenceSource?: never;
    }
  | {
      provider: 'firebase-ai-logic';
      insight: AiMemoryCoachInsight;
      statusMessage: string;
      inferenceSource?: MemoryCoachInferenceSource;
    };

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

