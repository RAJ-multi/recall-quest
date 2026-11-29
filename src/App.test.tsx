// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { App } from './App.tsx';
import { CHATS_STORAGE_KEY, createNewConversation } from './services/chatStorage.ts';
import type { AuthCallback } from './services/authCallbackUtils.ts';
import { createNewExam, EXAM_STORAGE_KEY } from './services/examStorage.ts';
import { SETTINGS_STORAGE_KEY } from './services/settingsStorage.ts';
import { intelligentCoachService } from './services/intelligentCoachService.ts';
import { ONBOARDING_STORAGE_KEY } from './services/onboardingStorage.ts';
import { storageNamespace } from './services/storageNamespace.ts';

const auth = vi.hoisted(() => ({
  callback: undefined as ((event: AuthChangeEvent, session: Session | null) => void) | undefined,
  callbackInfo: { kind: 'normal', error: null } as AuthCallback,
  initialize: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void) {
    auth.callback = callback;
    return { data: { subscription: { unsubscribe() {} } } };
  },
}));

vi.mock('./services/supabaseClient.ts', () => ({
  initialAuthCallback: auth.callbackInfo,
  isSupabaseConfigured: true,
  supabase: { auth },
}));

const NOW = '2026-11-29T00:00:00.000Z';
const chatKey = (id: string) => `u_${id}_${CHATS_STORAGE_KEY}`;
const makeSession = (id: string): Session => ({
  access_token: 'test-token',
  refresh_token: 'test-refresh',
  expires_in: 300,
  token_type: 'bearer',
  user: { id, created_at: NOW, user_metadata: { full_name: id }, app_metadata: {}, aud: 'authenticated' },
});

function seedProfile(id: string, title: string) {
  localStorage.setItem(`u_${id}_${ONBOARDING_STORAGE_KEY}`, JSON.stringify({ completedAt: NOW }));
  const conversation = createNewConversation(title);
  localStorage.setItem(chatKey(id), JSON.stringify({
    version: 1,
    conversations: { [conversation.id]: conversation },
    messages: { [conversation.id]: [] },
    activeConversationId: conversation.id,
    updatedAt: NOW,
  }));
}

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.resetAllMocks();
  auth.callbackInfo.kind = 'normal';
  auth.callbackInfo.error = null;
  auth.initialize.mockResolvedValue({ error: null });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  auth.getSession.mockResolvedValue({ data: { session: makeSession('alice') }, error: null });
  localStorage.clear();
  seedProfile('alice', 'Alice private notes');
  seedProfile('bob', 'Bob private notes');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  storageNamespace.setActiveUser(null, true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

async function click(label: string) {
  const button = [...container.querySelectorAll('button')].find(
    candidate => candidate.getAttribute('aria-label') === label || candidate.textContent.trim() === label
  );
  expect(button, label).toBeDefined();
  await act(async () => button!.click());
}

async function startReply() {
  type Reply = Awaited<ReturnType<typeof intelligentCoachService.respondToUser>>;
  let resolveReply!: (reply: Reply) => void;
  const reply = new Promise<Reply>(resolve => { resolveReply = resolve; });
  const respond = vi.spyOn(intelligentCoachService, 'respondToUser').mockReturnValue(reply);
  await click('Open AI Study Assistant');
  const input = container.querySelector('textarea')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, 'Private question');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click('Send message');
  expect(respond).toHaveBeenCalledOnce();
  return () => act(async () => resolveReply({ content: 'Previous profile reply', suggestedActions: [] }));
}

describe('account-owned interface', () => {
  it('keeps the workspace open and reports sign-out failure while the session persists', async () => {
    auth.signOut.mockResolvedValue({ error: new Error('Network unavailable') });
    await act(async () => root.render(<App />));
    await click('Sign Out');

    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(container.textContent).toContain('Could not confirm sign-out on this device');
    expect(container.textContent).toContain('Memory Games');
  });

  it('remounts the workspace and discards an old pending reply when the identity changes', async () => {
    await act(async () => root.render(<App />));
    const finishReply = await startReply();
    expect(container.textContent).toContain('Alice private notes');
    const bobBefore = localStorage.getItem(chatKey('bob'));

    await act(async () => auth.callback?.('SIGNED_IN', makeSession('bob')));
    expect(container.textContent).not.toContain('Alice private notes');
    await finishReply();
    expect(localStorage.getItem(chatKey('bob'))).toBe(bobBefore);
    expect(localStorage.getItem(chatKey('alice'))).not.toContain('Previous profile reply');
    await click('Open AI Study Assistant');
    expect(container.textContent).toContain('Bob private notes');
  });

  it('clears mounted chat state from Settings and discards replies still in flight', async () => {
    await act(async () => root.render(<App />));
    await click('Settings');
    const finishReply = await startReply();
    await click('Close AI Study Assistant');
    await click('Clear Chat History');
    await click('Confirm Action');
    await finishReply();

    expect(localStorage.getItem(chatKey('alice'))).toBeNull();
    await click('Open AI Study Assistant');
    expect(container.textContent).not.toContain('Alice private notes');
    expect(container.textContent).not.toContain('Previous profile reply');
  });
});

async function reloadApp() {
  await act(async () => root.unmount());
  root = createRoot(container);
  await act(async () => root.render(<App />));
}

describe('guest exit and sign-out ordering', () => {
  const guestFlag = 'recall_quest_auth_guest_active';
  const guestButton = 'Explore as Guest without an account →';

  it('clears a surviving device session on guest exit after a rejected recovery callback', async () => {
    auth.callbackInfo.kind = 'invalid-recovery';
    let deviceSession: Session | null = makeSession('alice');
    auth.getSession.mockImplementation(async () => ({ data: { session: deviceSession }, error: null }));
    auth.signOut.mockImplementation(async () => {
      deviceSession = null;
      auth.callback?.('SIGNED_OUT', null);
      return { error: null };
    });
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({ completedAt: NOW }));

    await act(async () => root.render(<App />));
    expect(auth.initialize).toHaveBeenCalledOnce();
    expect(deviceSession).not.toBeNull();
    await click(guestButton);
    await click('Exit Guest Mode');

    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(localStorage.getItem(guestFlag)).toBeNull();
    expect(auth.getSession).toHaveBeenCalled();
    auth.callbackInfo.kind = 'normal';
    await reloadApp();
    expect(container.textContent).toContain(guestButton);
    expect(storageNamespace.getActiveUserId()).toBeNull();
  });

  it('preserves a guest session started after SIGNED_OUT and before revocation finishes', async () => {
    let finishSignOut!: () => void;
    auth.signOut.mockImplementationOnce(() => {
      auth.callback?.('SIGNED_OUT', null);
      return new Promise(resolve => { finishSignOut = () => resolve({ error: null }); });
    });
    await act(async () => root.render(<App />));
    await click('Sign Out');
    await click(guestButton);
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

    await act(async () => finishSignOut());
    expect(localStorage.getItem(guestFlag)).toBe('true');
    expect(container.textContent).toContain('Get Started');
  });

  it('ignores an older completion after the same account signs in again', async () => {
    let finishSignOut!: () => void;
    auth.signOut.mockImplementationOnce(() => {
      auth.callback?.('SIGNED_OUT', null);
      return new Promise(resolve => { finishSignOut = () => resolve({ error: null }); });
    });
    await act(async () => root.render(<App />));
    await click('Sign Out');
    await act(async () => auth.callback?.('SIGNED_IN', makeSession('alice')));

    await act(async () => finishSignOut());
    expect(storageNamespace.getActiveUserId()).toBe('alice');
    expect(container.textContent).toContain('Memory Games');
    expect(container.textContent).not.toContain('Could not confirm sign-out');
  });
});

describe('guest import suspension', () => {
  const account = 'new-account';
  const destinationExams = `u_${account}_${EXAM_STORAGE_KEY}`;
  const destinationSettings = `u_${account}_${SETTINGS_STORAGE_KEY}`;
  const backupPrefix = `u_${account}_recall_quest_migration_backup_`;
  const guestSettings = '{"soundEffectsEnabled":false}';
  const exam = (title: string) => JSON.stringify([createNewExam({
    title, subject: 'History', examDate: '2027-01-30', priority: 'normal',
  })]);

  let guestExams: string;
  beforeEach(() => {
    auth.getSession.mockResolvedValue({ data: { session: makeSession(account) }, error: null });
    guestExams = exam('Guest exam');
    localStorage.setItem(EXAM_STORAGE_KEY, guestExams);
    localStorage.setItem(SETTINGS_STORAGE_KEY, guestSettings);
  });

  // Exercise the old entry point if it returns so the injected interleavings fail the regression.
  async function attemptImportIfOffered() {
    const button = [...container.querySelectorAll('button')].find(
      candidate => candidate.textContent.trim() === 'Import to My Account'
    );
    if (!button) return false;
    await act(async () => button.click());
    return true;
  }

  it('preserves an account exam saved by another tab at the old backup-before-copy boundary', async () => {
    const accountExams = exam('Concurrent account exam');
    const write = Storage.prototype.setItem;
    const saveFromOtherTab = () => write.call(localStorage, destinationExams, accountExams);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      write.call(this, key, value);
      if (key.startsWith(backupPrefix)) saveFromOtherTab();
    });

    await act(async () => root.render(<App />));
    if (!await attemptImportIfOffered()) saveFromOtherTab();

    expect(localStorage.getItem(destinationExams)).toBe(accountExams);
    expect(localStorage.getItem(EXAM_STORAGE_KEY)).toBe(guestExams);
    expect(container.textContent).not.toContain('Import Your Guest Study Data?');
  });

  it('keeps both profiles intact when the old second source deletion would throw', async () => {
    const remove = Storage.prototype.removeItem;
    const deletion = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, key) {
      if (key === SETTINGS_STORAGE_KEY) throw new Error('Injected second source deletion failure');
      remove.call(this, key);
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => root.render(<App />));
    await attemptImportIfOffered();

    expect(localStorage.getItem(EXAM_STORAGE_KEY)).toBe(guestExams);
    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBe(guestSettings);
    expect(localStorage.getItem(destinationExams)).toBeNull();
    expect(localStorage.getItem(destinationSettings)).toBeNull();
    expect(deletion).not.toHaveBeenCalledWith(EXAM_STORAGE_KEY);
    expect(deletion).not.toHaveBeenCalledWith(SETTINGS_STORAGE_KEY);
  });

  it('adds no backups across attempts when the old second destination write would hit quota', async () => {
    const write = Storage.prototype.setItem;
    const existingBackup = `${backupPrefix}previous`;
    write.call(localStorage, existingBackup, '{"previous":"backup"}');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === destinationSettings) throw new DOMException('Injected storage quota', 'QuotaExceededError');
      write.call(this, key, value);
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await act(async () => root.render(<App />));
    if (await attemptImportIfOffered()) await attemptImportIfOffered();
    else await reloadApp();

    expect(Object.keys(localStorage).filter(key => key.startsWith(backupPrefix))).toEqual([existingBackup]);
    expect(localStorage.getItem(existingBackup)).toBe('{"previous":"backup"}');
    expect(localStorage.getItem(EXAM_STORAGE_KEY)).toBe(guestExams);
    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBe(guestSettings);
    expect(localStorage.getItem(destinationExams)).toBeNull();
    expect(localStorage.getItem(destinationSettings)).toBeNull();
  });
});
