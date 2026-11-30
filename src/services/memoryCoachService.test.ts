import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameSessionSummary } from '../types/game.ts';
import type { FirebaseCoachClient, FirebaseCoachRequest, FirebaseCoachResult } from './firebaseAIClient.ts';
import { firebaseAIClient } from './firebaseAIClient.ts';
import {
  MemoryCoachService,
  parseMemoryCoachInsight,
} from './memoryCoachService.ts';

const validInsight = {
  patternSummary: 'You recalled most concepts accurately.',
  recurringMistakes: ['A key term was omitted.'],
  suggestedTechniques: [
    {
      technique: 'chunking',
      name: 'Group the terms',
      description: 'Organize related terms together.',
      appliedExample: 'Practice the three related terms as one group.',
    },
  ],
  recommendedNextStep: 'Replay the missed cards.',
};

const summary: GameSessionSummary = {
  sessionId: 'session-1',
  mode: 'code',
  examId: 'exam-1',
  examTitle: 'Biology',
  subject: 'Science',
  topicId: 'topic-1',
  topicTitle: 'Cells',
  startedAt: '2026-11-28T00:00:00.000Z',
  endedAt: '2026-11-28T00:05:00.000Z',
  totalCards: 1,
  correctCount: 0,
  accuracyPercentage: 0,
  totalXp: 0,
  attempts: [],
  missedCards: [],
};

function makeClient(overrides: Partial<FirebaseCoachRequest> = {}) {
  const request: FirebaseCoachRequest = {
    initializeDeviceModel: vi.fn().mockResolvedValue(undefined),
    generateContent: vi.fn().mockResolvedValue({
      text: JSON.stringify(validInsight),
      inferenceSource: 'on_device',
    }),
    ...overrides,
  };
  return {
    ...request,
    createRequest: vi.fn<FirebaseCoachClient['createRequest']>(() => request),
    getAppCheckStatus: vi.fn<FirebaseCoachClient['getAppCheckStatus']>(() => ({ kind: 'ok' })),
    getDeviceAvailability: vi.fn<FirebaseCoachClient['getDeviceAvailability']>(async () => 'available'),
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('MemoryCoachService', () => {
  it('does not initialize or generate a hybrid request without cloud consent', async () => {
    const client = makeClient();
    const service = new MemoryCoachService(client);

    const result = await service.analyzeSession(summary, { mode: 'hybrid' });

    expect(result.provider).toBe('rule-based-engine');
    expect(result.statusMessage).toContain('No Firebase request was made');
    expect(client.createRequest).not.toHaveBeenCalled();
    expect(client.initializeDeviceModel).not.toHaveBeenCalled();
    expect(client.generateContent).not.toHaveBeenCalled();
  });

  it('uses consented hybrid inference and preserves the SDK-reported cloud source', async () => {
    const client = makeClient({
      generateContent: vi.fn().mockResolvedValue({
        text: JSON.stringify(validInsight),
        inferenceSource: 'in_cloud',
      }),
    });
    const service = new MemoryCoachService(client);

    const result = await service.analyzeSession(summary, {
      mode: 'hybrid',
      cloudConsent: true,
    });

    expect(client.createRequest).toHaveBeenCalledWith('hybrid', expect.any(AbortSignal));
    expect(client.initializeDeviceModel).toHaveBeenCalledBefore(vi.mocked(client.generateContent));
    expect(client.generateContent).toHaveBeenCalledWith(expect.any(String));
    expect(result.provider).toBe('firebase-ai-logic');
    if (result.provider === 'firebase-ai-logic') {
      expect(result.inferenceSource).toBe('in_cloud');
      expect(result.statusMessage).toContain('cloud inference source');
    }
  });

  it('attempts consented cloud-capable generation if device initialization fails', async () => {
    const client = makeClient({
      initializeDeviceModel: vi.fn().mockRejectedValue(new Error('Device model unavailable')),
      generateContent: vi.fn().mockResolvedValue({
        text: JSON.stringify(validInsight),
        inferenceSource: 'in_cloud',
      }),
    });
    const service = new MemoryCoachService(client);

    const result = await service.analyzeSession(summary, {
      mode: 'hybrid',
      cloudConsent: true,
    });

    expect(client.generateContent).toHaveBeenCalledOnce();
    expect(result.provider).toBe('firebase-ai-logic');
  });

  it('allows local-only inference without cloud consent and passes the local-only mode', async () => {
    const client = makeClient();
    const service = new MemoryCoachService(client);

    const result = await service.analyzeSession(summary, { mode: 'on-device' });

    expect(client.createRequest).toHaveBeenCalledWith('on-device', expect.any(AbortSignal));
    expect(client.initializeDeviceModel).toHaveBeenCalledBefore(vi.mocked(client.generateContent));
    expect(client.generateContent).toHaveBeenCalledOnce();
    expect(result.provider).toBe('firebase-ai-logic');
  });

  it('falls back to the deterministic coach when structured output is invalid', async () => {
    const client = makeClient({
      generateContent: vi.fn().mockResolvedValue({
        text: '{"patternSummary":"Not enough fields"}',
        inferenceSource: 'on_device',
      }),
    });
    const service = new MemoryCoachService(client);

    const result = await service.analyzeSession(summary, { mode: 'on-device' });

    expect(result.provider).toBe('rule-based-engine');
    expect(result.statusMessage).toContain('did not match the expected format');
  });

  it('falls back when Firebase fails, without inventing an inference source', async () => {
    const client = makeClient({
      initializeDeviceModel: vi.fn().mockRejectedValue(new Error('Unavailable')),
    });
    const service = new MemoryCoachService(client);

    const result = await service.analyzeSession(summary, { mode: 'on-device' });

    expect(result.provider).toBe('rule-based-engine');
    expect(result.statusMessage).toContain('could not be prepared');
    expect(client.generateContent).not.toHaveBeenCalled();
    expect('inferenceSource' in result).toBe(false);
  });

  it('gives the SDK a consented hybrid request while the model download is stalled', async () => {
    vi.useFakeTimers();
    const client = makeClient({
      initializeDeviceModel: vi.fn(() => new Promise<void>(() => {})),
      generateContent: vi.fn().mockResolvedValue({
        text: JSON.stringify(validInsight),
        inferenceSource: 'in_cloud',
      }),
    });
    const onProgress = vi.fn();
    const pending = new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid', cloudConsent: true, onProgress,
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(client.initializeDeviceModel).toHaveBeenCalledOnce();
    expect(client.generateContent).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_500);
    expect(client.createRequest).toHaveBeenCalledWith('hybrid', expect.any(AbortSignal));
    expect(client.generateContent).toHaveBeenCalledOnce();
    expect(onProgress).toHaveBeenLastCalledWith({ phase: 'generating', preparation: 'still-pending' });
    expect(await pending).toMatchObject({ provider: 'firebase-ai-logic', inferenceSource: 'in_cloud' });
  });

  it('times out a stalled local-only download without generating even if it later completes', async () => {
    vi.useFakeTimers();
    const preparation = deferred<void>();
    const initialize = vi.fn<FirebaseCoachRequest['initializeDeviceModel']>(() => preparation.promise);
    const client = makeClient({ initializeDeviceModel: initialize });
    const onProgress = vi.fn();
    const pending = new MemoryCoachService(client).analyzeSession(summary, { mode: 'on-device', onProgress });
    await vi.advanceTimersByTimeAsync(0);
    const [progress] = initialize.mock.calls[0];
    expect(progress).toBeDefined();
    if (!progress) throw new Error('Expected a download progress callback');
    progress(0.25);
    expect(onProgress).toHaveBeenLastCalledWith({ phase: 'downloading', progress: 0.25 });

    await vi.advanceTimersByTimeAsync(30_000);
    expect(await pending).toMatchObject({ provider: 'rule-based-engine', statusMessage: expect.stringContaining('preparation timed out') });
    progress(1);
    preparation.resolve();
    await Promise.resolve();
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(client.generateContent).not.toHaveBeenCalled();
  });

  it('cancels a consented request during preparation without allowing a later cloud call', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const preparation = deferred<void>();
    const client = makeClient({ initializeDeviceModel: vi.fn(() => preparation.promise) });
    const pending = new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid', cloudConsent: true, signal: controller.signal,
    });
    controller.abort();
    expect(await pending).toMatchObject({ provider: 'rule-based-engine', statusMessage: expect.stringContaining('canceled') });
    preparation.resolve();
    await vi.runAllTimersAsync();
    expect(client.generateContent).not.toHaveBeenCalled();
  });

  it('checks for cancellation at the handoff from preparation to generation', async () => {
    const controller = new AbortController();
    const client = makeClient();
    const result = await new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid', cloudConsent: true, signal: controller.signal,
      onProgress: (status) => {
        if (status.phase === 'generating') controller.abort();
      },
    });

    expect(result.statusMessage).toContain('canceled');
    expect(client.generateContent).not.toHaveBeenCalled();
  });

  it.each(['cancel', 'timeout'] as const)('aborts in-flight generation on %s and ignores a late result', async (end) => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const generation = deferred<FirebaseCoachResult>();
    const client = makeClient({ generateContent: vi.fn(() => generation.promise) });
    const pending = new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid', cloudConsent: true, signal: controller.signal,
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(client.generateContent).toHaveBeenCalledOnce();
    const requestSignal = client.createRequest.mock.calls[0][1];

    if (end === 'cancel') controller.abort();
    else await vi.advanceTimersByTimeAsync(30_000);

    expect(await pending).toMatchObject({
      provider: 'rule-based-engine',
      statusMessage: expect.stringContaining(end === 'cancel' ? 'canceled' : 'timed out'),
    });
    expect(requestSignal.aborted).toBe(true);
    generation.resolve({ text: JSON.stringify(validInsight), inferenceSource: 'in_cloud' });
    await vi.runAllTimersAsync();
    expect(client.generateContent).toHaveBeenCalledOnce();
  });

  it('rejects malformed technique enums during output validation', () => {
    const invalidInsight = {
      ...validInsight,
      suggestedTechniques: [{ ...validInsight.suggestedTechniques[0], technique: 'made-up' }],
    };

    expect(parseMemoryCoachInsight(JSON.stringify(invalidInsight))).toBeNull();
  });

  it('reports an App Check failure when token exchange is rejected', async () => {
    const client = makeClient({
      generateContent: vi.fn().mockRejectedValue({
        code: 'ai/request-error',
        customErrorData: { status: 401 },
      }),
    });
    client.getAppCheckStatus.mockReturnValue({ kind: 'error', code: 'appCheck/fetch-status-error' });

    const result = await new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid',
      cloudConsent: true,
    });

    expect(result.provider).toBe('rule-based-engine');
    expect(result.statusMessage).toContain('App Check');
  });

  it('reports an unauthorized rejection for a 401 without an App Check failure', async () => {
    const client = makeClient({
      generateContent: vi.fn().mockRejectedValue({
        code: 'ai/request-error',
        customErrorData: { status: 401 },
      }),
    });

    const result = await new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid',
      cloudConsent: true,
    });

    expect(result.statusMessage).toContain('unauthorized');
  });

  it('reports a rate limit for a 429 response', async () => {
    const client = makeClient({
      generateContent: vi.fn().mockRejectedValue({ customErrorData: { status: 429 } }),
    });

    const result = await new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid',
      cloudConsent: true,
    });

    expect(result.statusMessage).toContain('rate limited');
  });

  it('reports a network error for a fetch failure', async () => {
    const client = makeClient({
      generateContent: vi.fn().mockRejectedValue({ code: 'ai/fetch-error' }),
    });

    const result = await new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid',
      cloudConsent: true,
    });

    expect(result.statusMessage).toContain('network error');
  });

  it('skips on-device requests when the model is unavailable', async () => {
    const client = makeClient();
    client.getDeviceAvailability.mockResolvedValue('unavailable');

    const result = await new MemoryCoachService(client).analyzeSession(summary, { mode: 'on-device' });

    expect(client.createRequest).not.toHaveBeenCalled();
    expect(client.generateContent).not.toHaveBeenCalled();
    expect(result.provider).toBe('rule-based-engine');
    expect(result.statusMessage).toContain('unavailable');
  });

  it('routes a consented hybrid request to cloud when on-device is unavailable', async () => {
    const client = makeClient({
      generateContent: vi.fn().mockResolvedValue({
        text: JSON.stringify(validInsight),
        inferenceSource: 'in_cloud',
      }),
    });
    client.getDeviceAvailability.mockResolvedValue('unavailable');

    const result = await new MemoryCoachService(client).analyzeSession(summary, {
      mode: 'hybrid',
      cloudConsent: true,
    });

    expect(client.initializeDeviceModel).not.toHaveBeenCalled();
    expect(client.generateContent).toHaveBeenCalledOnce();
    expect(result.provider).toBe('firebase-ai-logic');
  });

  it('reports unsupported on-device inference for browsers without the Prompt API', async () => {
    const client = makeClient();
    client.getDeviceAvailability.mockResolvedValue('unsupported');

    const result = await new MemoryCoachService(client).analyzeSession(summary, { mode: 'on-device' });

    expect(client.createRequest).not.toHaveBeenCalled();
    expect(result.provider).toBe('rule-based-engine');
    expect(result.statusMessage).toContain('unavailable');
  });
});

describe('Firebase coach client', () => {
  it('fails closed before creating a model for local-only mode without the Chrome Prompt API', () => {
    vi.stubGlobal('window', {});

    expect(() => firebaseAIClient.createRequest('on-device', new AbortController().signal))
      .toThrow('The Chrome Prompt API is unavailable.');
  });
});
