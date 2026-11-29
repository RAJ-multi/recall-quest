import { getApps, initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  SchemaType,
  type AI,
  type SchemaRequest,
} from 'firebase/ai';
import type { MemoryCoachInferenceSource } from '../types/game.ts';

export type CoachInferenceMode = 'hybrid' | 'on-device';

export interface FirebaseCoachResult {
  text: string;
  inferenceSource?: MemoryCoachInferenceSource;
}

export interface FirebaseCoachRequest {
  initializeDeviceModel(onDownloadProgress?: (progressValue: number) => void): Promise<void>;
  generateContent(prompt: string): Promise<FirebaseCoachResult>;
}

export interface FirebaseCoachClient {
  createRequest(mode: CoachInferenceMode, signal: AbortSignal): FirebaseCoachRequest;
}

const insightSchema: SchemaRequest = {
  type: SchemaType.OBJECT,
  properties: {
    patternSummary: { type: SchemaType.STRING },
    recurringMistakes: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    suggestedTechniques: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          technique: {
            type: SchemaType.STRING,
            enum: ['acronym', 'loci', 'chunking', 'phonetic', 'association'],
          },
          name: { type: SchemaType.STRING },
          description: { type: SchemaType.STRING },
          appliedExample: { type: SchemaType.STRING },
        },
        required: ['technique', 'name', 'description', 'appliedExample'],
      },
    },
    recommendedNextStep: { type: SchemaType.STRING },
  },
  required: [
    'patternSummary',
    'recurringMistakes',
    'suggestedTechniques',
    'recommendedNextStep',
  ],
};

function readFirebaseConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;
  const recaptchaSiteKey = import.meta.env.VITE_FIREBASE_RECAPTCHA_ENTERPRISE_SITE_KEY;

  if (!apiKey || !authDomain || !projectId || !appId || !recaptchaSiteKey) {
    throw new Error('Firebase AI Logic is not configured for this environment.');
  }

  return {
    firebaseConfig: {
      apiKey,
      authDomain,
      projectId,
      appId,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    },
    recaptchaSiteKey,
  };
}

class FirebaseAIClientImpl implements FirebaseCoachClient {
  private ai?: AI;

  private getAIService(): AI {
    if (this.ai) return this.ai;

    const { firebaseConfig, recaptchaSiteKey } = readFirebaseConfig();
    const app = getApps().find((candidate) => candidate.name === '[DEFAULT]')
      ?? initializeApp(firebaseConfig);

    const debugGlobal = globalThis as typeof globalThis & {
      FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean;
    };
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG === 'true') {
      debugGlobal.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }

    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });

    this.ai = getAI(app, { backend: new GoogleAIBackend() });
    return this.ai;
  }

  createRequest(mode: CoachInferenceMode, signal: AbortSignal): FirebaseCoachRequest {
    signal.throwIfAborted();
    // SDK 13.4 can use the cloud route if it cannot create a Chrome adapter.
    if (mode === 'on-device' &&
      (typeof window === 'undefined' || !('LanguageModel' in window) || !window.LanguageModel)) {
      throw new Error('The Chrome Prompt API is unavailable.');
    }

    const model = getGenerativeModel(this.getAIService(), {
      mode: mode === 'hybrid' ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: { signal },
        promptOptions: { responseConstraint: insightSchema },
      },
    });

    return {
      initializeDeviceModel(onDownloadProgress) {
        signal.throwIfAborted();
        return model.initializeDeviceModel(onDownloadProgress);
      },
      async generateContent(prompt) {
        signal.throwIfAborted();
        const { response } = await model.generateContent({
          contents: [{ role: 'user', parts: [{ type: 'text', text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: insightSchema,
          },
        }, { signal });

        const source = response.inferenceSource;
        return {
          text: response.text(),
          inferenceSource:
            source === InferenceSource.ON_DEVICE || source === InferenceSource.IN_CLOUD
              ? source
              : undefined,
        };
      },
    };
  }
}

export const firebaseAIClient: FirebaseCoachClient = new FirebaseAIClientImpl();
