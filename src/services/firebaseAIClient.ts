import { getApps, initializeApp } from 'firebase/app';
import { initializeAppCheck, onTokenChanged, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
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

/**
 * On-device inference readiness as reported by Chrome's Prompt API
 * (`LanguageModel.availability()`), plus an `unsupported` state for browsers
 * that do not expose the API at all.
 */
export type DeviceModelAvailability =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'unsupported';

/**
 * Safe App Check diagnostic state. Only a failure code is retained; the token
 * itself is never read, stored, or logged.
 */
export type FirebaseCoachAppCheckStatus =
  | { kind: 'ok' }
  | { kind: 'error'; code: string };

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
  getAppCheckStatus(): FirebaseCoachAppCheckStatus;
  getDeviceAvailability(): Promise<DeviceModelAvailability>;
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

/**
 * Minimal view of the Chrome Prompt API surface used by this client. Keeping a
 * local type avoids importing the SDK's `@internal` LanguageModel type while
 * still using the documented `LanguageModel.availability()` API.
 */
interface ChromePromptApi {
  availability(
    options?: unknown
  ): Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>;
}

function getChromePromptApi(): ChromePromptApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { LanguageModel?: ChromePromptApi }).LanguageModel;
}

async function readDeviceAvailability(): Promise<DeviceModelAvailability> {
  const api = getChromePromptApi();
  if (!api) return 'unsupported';
  try {
    return await api.availability();
  } catch {
    return 'unavailable';
  }
}

function readErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

class FirebaseAIClientImpl implements FirebaseCoachClient {
  private ai?: AI;
  private appCheckErrorCode?: string;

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

    const appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
    // Observe App Check failures without reading the token payload. The next
    // callback is a deliberate no-op: tokens are never stored or logged; only
    // failure codes are retained for diagnostics.
    onTokenChanged(
      appCheck,
      () => {},
      (error) => {
        this.appCheckErrorCode = readErrorCode(error) ?? 'appCheck/unknown';
      },
    );

    this.ai = getAI(app, { backend: new GoogleAIBackend() });
    return this.ai;
  }

  getAppCheckStatus(): FirebaseCoachAppCheckStatus {
    return this.appCheckErrorCode
      ? { kind: 'error', code: this.appCheckErrorCode }
      : { kind: 'ok' };
  }

  getDeviceAvailability(): Promise<DeviceModelAvailability> {
    return readDeviceAvailability();
  }

  createRequest(mode: CoachInferenceMode, signal: AbortSignal): FirebaseCoachRequest {
    signal.throwIfAborted();
    // SDK 13.4 can use the cloud route if it cannot create a Chrome adapter.
    if (mode === 'on-device' && !getChromePromptApi()) {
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
