// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { App } from './App.tsx';
import { CHATS_STORAGE_KEY, createNewConversation } from './services/chatStorage.ts';
import type { AuthCallback } from './services/authCallbackUtils.ts';
import { createNewExam, createNewTopic, EXAM_STORAGE_KEY } from './services/examStorage.ts';
import { SETTINGS_STORAGE_KEY } from './services/settingsStorage.ts';
import { PROFILE_STORAGE_KEY } from './services/profileStorage.ts';
import { intelligentCoachService } from './services/intelligentCoachService.ts';
import { ONBOARDING_STORAGE_KEY } from './services/onboardingStorage.ts';
import { storageNamespace } from './services/storageNamespace.ts';
import { ANALYTICS_STORAGE_KEY, loadSessionHistory } from './services/analyticsStorage.ts';
import { loadSrsRecords } from './services/srsStorage.ts';
import { GameSessionSummaryView } from './components/games/GameSessionSummaryView.tsx';
import { firebaseAIClient } from './services/firebaseAIClient.ts';
import { evaluateRecallAnswer, summarizeRecallAttempts } from './services/recallEvaluator.ts';
import type { GameSessionSummary, RecallAttempt } from './types/game.ts';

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
  // jsdom lacks native modal operations. Focus and layout are also checked in Chrome.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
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
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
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
  await click('Open Study Assistant');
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
    await click('Open Study Assistant');
    expect(container.textContent).toContain('Bob private notes');
  });

  it('clears mounted chat state from Settings and discards replies still in flight', async () => {
    await act(async () => root.render(<App />));
    await click('Settings');
    const finishReply = await startReply();
    await click('Close Study Assistant');
    await click('Clear Chat History');
    await click('Confirm Action');
    await finishReply();

    expect(localStorage.getItem(chatKey('alice'))).toBeNull();
    await click('Open Study Assistant');
    expect(container.textContent).not.toContain('Alice private notes');
    expect(container.textContent).not.toContain('Previous profile reply');
  });
});

async function reloadApp() {
  await act(async () => root.unmount());
  root = createRoot(container);
  await act(async () => root.render(<App />));
}

describe('profile customizations', () => {
  const accountProfileKey = `u_alice_${PROFILE_STORAGE_KEY}`;
  const profileDialog = () => container.querySelector<HTMLDialogElement>('dialog.profile-popover[open]');
  const nameInput = () => profileDialog()!.querySelector<HTMLInputElement>('input[maxlength="60"]')!;

  beforeEach(() => {
    localStorage.setItem(`u_alice_${SETTINGS_STORAGE_KEY}`, JSON.stringify({ reducedMotion: true }));
    localStorage.setItem(`u_bob_${SETTINGS_STORAGE_KEY}`, JSON.stringify({ reducedMotion: true }));
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ reducedMotion: true }));
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({ completedAt: NOW }));
  });

  async function openProfile() {
    await click('Customize profile');
    await vi.waitFor(() => expect(profileDialog()).toBeTruthy());
  }

  async function fill(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
    await act(async () => {
      const prototype = element instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  it('anchors to the header trigger, manages focus, and protects a draft from dismissal', async () => {
    await act(async () => root.render(<App />));
    const trigger = container.querySelector<HTMLButtonElement>('.profile-trigger')!;
    await openProfile();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(profileDialog()!.querySelector('h2'));

    await fill(nameInput(), 'Draft Scholar');
    expect(profileDialog()!.querySelector('.profile-preview strong')?.textContent).toBe('Draft Scholar');
    expect(container.querySelector('.dashboard-header__title')?.textContent).toContain('alice');
    await act(async () => profileDialog()!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(profileDialog()!.textContent).toContain('Discard your unsaved profile changes?');
    expect(document.activeElement?.textContent).toBe('Keep editing');
    await click('Keep editing');
    expect(nameInput().value).toBe('Draft Scholar');
    await click('Cancel');
    await click('Discard changes');
    expect(profileDialog()).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(localStorage.getItem(accountProfileKey)).toBeNull();

    await openProfile();
    await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(profileDialog()).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('saves name, bio and avatar color without changing account data or progression', async () => {
    const session = makeSession('alice');
    session.user.email = 'alice@example.test';
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    localStorage.setItem(`u_alice_${ANALYTICS_STORAGE_KEY}`, JSON.stringify([{
      sessionId: 'first-profile-recall', mode: 'code', examId: 'previous-exam',
      examTitle: 'Algebra', subject: 'Math', startedAt: NOW, endedAt: NOW,
      totalCards: 5, correctCount: 5, accuracyPercentage: 100, totalXp: 125,
      attempts: [], missedCards: [],
    }]));
    await act(async () => root.render(<App />));
    await openProfile();
    expect(profileDialog()!.querySelector('.profile-details')?.textContent).toContain('alice@example.test');
    expect(profileDialog()!.querySelector('.profile-details')?.textContent).toContain('125');
    expect(profileDialog()!.textContent).toContain('First recall session');
    expect(profileDialog()!.textContent).not.toContain('Reached level five');
    await fill(nameInput(), '  Ada Scholar  ');
    await fill(profileDialog()!.querySelector('textarea')!, 'Learning in small steps.');
    await act(async () => profileDialog()!.querySelector<HTMLInputElement>('input[aria-label="Teal"]')!.click());
    await click('Save profile');

    expect(profileDialog()).toBeNull();
    expect(container.querySelector('.dashboard-header__title')?.textContent).toContain('Ada Scholar');
    expect(container.querySelector('.welcome-hero__heading')?.textContent).toContain('Ada');
    expect(container.querySelector('.profile-trigger [data-avatar-color]')?.getAttribute('data-avatar-color')).toBe('teal');
    expect(JSON.parse(localStorage.getItem(accountProfileKey)!)).toEqual({
      version: 1, displayName: 'Ada Scholar', bio: 'Learning in small steps.', color: 'teal',
    });
    expect(container.textContent).not.toContain('alice@example.test');
    expect(session.user.user_metadata.full_name).toBe('alice');

    await reloadApp();
    await openProfile();
    expect(nameInput().value).toBe('Ada Scholar');
    expect(profileDialog()!.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe('Learning in small steps.');
  });

  it('isolates account and guest customizations, including when identities change with the panel open', async () => {
    localStorage.setItem(accountProfileKey, JSON.stringify({ version: 1, displayName: 'Alice Local', bio: 'Alice private bio', color: 'violet' }));
    await act(async () => root.render(<App />));
    await openProfile();
    await fill(nameInput(), 'Abandoned draft');
    await act(async () => auth.callback?.('SIGNED_IN', makeSession('bob')));
    expect(profileDialog()).toBeNull();
    expect(container.textContent).not.toContain('Alice Local');
    await openProfile();
    expect(nameInput().value).toBe('bob');
    expect(profileDialog()!.textContent).not.toContain('Alice private bio');

    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    await act(async () => auth.callback?.('SIGNED_OUT', null));
    await click('Explore as Guest without an account →');
    await openProfile();
    expect(profileDialog()!.textContent).toContain('No email on this profile');
    await fill(nameInput(), 'Guest Local');
    await click('Save profile');
    await reloadApp();
    expect(container.querySelector('.profile-trigger')?.textContent).toContain('Guest Local');
    expect(JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY)!).displayName).toBe('Guest Local');
    expect(JSON.parse(localStorage.getItem(accountProfileKey)!).displayName).toBe('Alice Local');
    expect(localStorage.getItem(`u_bob_${PROFILE_STORAGE_KEY}`)).toBeNull();
  });

  it('can remove and restore a provider photo without writing to account metadata', async () => {
    const session = makeSession('alice');
    const avatarUrl = 'https://example.test/avatar.png';
    session.user.user_metadata.avatar_url = avatarUrl;
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    await act(async () => root.render(<App />));
    expect(container.querySelector('.profile-trigger img')?.getAttribute('src')).toBe(avatarUrl);

    await openProfile();
    await click('Remove photo');
    await click('Save profile');
    await reloadApp();
    expect(container.querySelector('.profile-trigger img')).toBeNull();
    expect(JSON.parse(localStorage.getItem(accountProfileKey)!).picture).toBeNull();

    await openProfile();
    await click('Use account photo');
    await click('Save profile');
    expect(container.querySelector('.profile-trigger img')?.getAttribute('src')).toBe(avatarUrl);
    expect(session.user.user_metadata.avatar_url).toBe(avatarUrl);
  });
});

async function selectLanguage(language: string) {
  const select = container.querySelector<HTMLSelectElement>('.language-picker select')!;
  await act(async () => {
    select.value = language;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.dynamicImportSettled();
  });
  await vi.waitFor(() => expect(document.documentElement.lang).toBe(language));
}

it('switches languages in place and keeps account preferences isolated from guest preferences', async () => {
  const accountKey = `u_alice_${SETTINGS_STORAGE_KEY}`;
  localStorage.setItem(accountKey, JSON.stringify({ liquidGlass: true, reducedMotion: true }));
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ language: 'es' }));
  await act(async () => root.render(<App />));

  expect(document.documentElement.lang).toBe('en');
  await click('Settings');
  const sectionHeading = [...container.querySelectorAll('h2')]
    .find((heading) => heading.textContent === 'Language & Region');
  expect(sectionHeading).toBeDefined();
  await selectLanguage('ar');
  expect(document.documentElement.dir).toBe('rtl');
  expect(sectionHeading?.textContent).not.toBe('Language & Region');
  expect(container.querySelector('.app-shell')?.hasAttribute('data-liquid-glass')).toBe(true);
  expect(document.documentElement.dataset.reducedMotion).toBe('true');
  expect(JSON.parse(localStorage.getItem(accountKey)!).language).toBe('ar');
  expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!).language).toBe('es');

  await reloadApp();
  expect(document.documentElement.lang).toBe('ar');
  expect(document.documentElement.dir).toBe('rtl');
  await act(async () => auth.callback?.('SIGNED_IN', makeSession('bob')));
  expect(document.documentElement.lang).toBe('en');
  expect(document.documentElement.dir).toBe('ltr');
});

it('restores the guest language after reload and mirrors the layout for Urdu', async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  await act(async () => root.render(<App />));
  const select = container.querySelector<HTMLSelectElement>('.language-picker select')!;
  expect([...select.options].find((option) => option.value === 'ur')?.text).toBe('اردو');
  await selectLanguage('ur');
  expect(document.documentElement.dir).toBe('rtl');
  expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!).language).toBe('ur');
  await reloadApp();
  expect(document.documentElement.lang).toBe('ur');
  expect(document.documentElement.dir).toBe('rtl');
});

it('keeps Liquid Glass opt-in and restores the Appearance switch after reload', async () => {
  const settingsKey = `u_alice_${SETTINGS_STORAGE_KEY}`;
  localStorage.setItem(settingsKey, JSON.stringify({ version: 1, theme: 'light' }));
  await act(async () => root.render(<App />));
  await click('Settings');

  const glassSwitch = () => container.querySelector<HTMLButtonElement>('#liquid-glass')!;
  const glassEnabled = () => container.querySelector('.app-shell')!.hasAttribute('data-liquid-glass');
  expect(glassSwitch().getAttribute('aria-checked')).toBe('false');
  expect(glassEnabled()).toBe(false);

  await act(async () => glassSwitch().click());
  expect(glassEnabled()).toBe(true);
  expect(JSON.parse(localStorage.getItem(settingsKey)!)).toMatchObject({ theme: 'light', liquidGlass: true });
  await reloadApp();
  expect(glassEnabled()).toBe(true);
  await click('Settings');
  expect(glassSwitch().getAttribute('aria-checked')).toBe('true');

  await click('Dark');
  expect(glassEnabled()).toBe(true);
  await act(async () => glassSwitch().click());
  expect(glassEnabled()).toBe(false);
  await reloadApp();
  expect(glassEnabled()).toBe(false);
  expect(document.documentElement.dataset.theme).toBe('dark');
});

it('conceals the current answer and updates saved XP and level immediately after a recall session', async () => {
  const exam = createNewExam({ title: 'Algebra final', subject: 'x > 0', examDate: '2027-01-05', priority: 'normal' });
  const topic = createNewTopic('x > 0');
  localStorage.setItem(`u_alice_${EXAM_STORAGE_KEY}`, JSON.stringify([{ ...exam, topics: [topic] }]));
  localStorage.setItem(`u_alice_${ANALYTICS_STORAGE_KEY}`, JSON.stringify([{
    sessionId: 'old-session', mode: 'code', examId: 'previous-exam', examTitle: 'Previous exam',
    subject: 'Algebra', startedAt: NOW, endedAt: NOW, totalCards: 10, correctCount: 10,
    accuracyPercentage: 100, totalXp: 490, attempts: [], missedCards: [],
  }]));
  await act(async () => root.render(<App />));
  expect(container.querySelector('.level-indicator')?.getAttribute('title')).toBe('Level 1 (490 / 500 XP)');
  await click('Memory GamesArena');
  await click('Launch Code Recall Session');
  expect(container.querySelector('.game-stage-container')?.textContent).toContain('x > 0');

  await click('Ready to Recall Now');
  expect(container.querySelector('.game-stage-container')?.textContent).not.toContain('x > 0');
  const input = container.querySelector<HTMLInputElement>('#code-recall-input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'x > 0');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click('Verify Recall');
  expect(container.querySelector('.game-stage-container')?.textContent).toContain('x > 0');
  await click('View Session Results');
  expect(container.querySelector('.game-summary-view')?.textContent).toContain('Level 2');
  await act(async () => container.querySelector<HTMLElement>('.game-summary-attempt-item__header')!.click());
  const [, submittedAnswer] = container.querySelectorAll('.game-summary-attempt-detail-grid p');
  expect(submittedAnswer.classList.contains('text-emerald')).toBe(true);
  expect(submittedAnswer.classList.contains('text-amber')).toBe(false);
  expect(container.querySelector('.level-indicator')?.getAttribute('title')).toBe('Level 2 (40 / 500 XP)');
  expect(loadSessionHistory().sessions.map(({ totalXp }) => totalXp)).toEqual([50, 490]);
  expect(Object.values(loadSrsRecords().records)[0]).toMatchObject({ totalReviews: 1, successfulReviews: 1 });

  await click('Play Another Deck');
  await click('Launch Code Recall Session');
  await click('Ready to Recall Now');
  const secondInput = container.querySelector<HTMLInputElement>('#code-recall-input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(secondInput, 'x > 0');
    secondInput.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click("I Don't Remember (Give Up)");
  await click('View Session Results');
  expect(container.querySelector('.game-summary-view')?.textContent).toContain('1 missed');
  expect(container.querySelector('.game-summary-view')?.textContent).toContain('Replay 1 to review');
  expect(loadSessionHistory().sessions[0].attempts[0].evaluation).toMatchObject({ grade: 'missed', reason: 'blank', xpAwarded: 0 });
  const savedHistory = loadSessionHistory();
  const savedSchedule = loadSrsRecords();
  await vi.waitFor(() => expect(container.textContent).toContain('Try a follow-up'));
  await click('Try a follow-up');
  expect(container.textContent).toContain('Study, hide, retry');
  expect(container.textContent).toContain('Rule-based retry');
  expect(container.textContent).not.toContain('AI-generated question');
  const coachCopy = new Event('copy', { bubbles: true, cancelable: true });
  await act(async () => container.querySelector('.recall-memorization-content')!.dispatchEvent(coachCopy));
  expect(coachCopy.defaultPrevented).toBe(true);
  await click('Hide answer and try');
  const practice = container.querySelector('[aria-label="Coach practice"]')!;
  expect(container.querySelector('.game-summary-view')?.textContent).not.toContain('x > 0');
  expect(container.querySelector('.game-summary-breakdown-card')).toBeNull();
  const practiceInput = practice.querySelector('input')!;
  expect(document.activeElement).toBe(practiceInput);
  const coachPaste = new Event('paste', { bubbles: true, cancelable: true });
  await act(async () => practiceInput.dispatchEvent(coachPaste));
  expect(coachPaste.defaultPrevented).toBe(true);
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(practiceInput, 'x > 0');
    practiceInput.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => practiceInput.form!.requestSubmit());
  expect(practice.querySelector('[role="status"]')?.textContent).toContain('Correct on this attempt');
  expect(practice.textContent).toContain('x > 0');
  await click('See revision plan');
  expect(document.activeElement?.textContent).toContain('Revision plan');
  expect(loadSessionHistory()).toEqual(savedHistory);
  expect(loadSrsRecords()).toEqual(savedSchedule);
  expect(container.querySelector('.level-indicator')?.getAttribute('title')).toBe('Level 2 (40 / 500 XP)');
  await click('Replay 1 to review');
  await click('Ready to Recall Now');
  expect(container.querySelector('.game-stage-container')?.textContent).not.toContain('x > 0');

  await reloadApp();
  expect(container.querySelector('.level-indicator')?.getAttribute('title')).toBe('Level 2 (40 / 500 XP)');
});

it('uses a consented AI question, corrects the new response locally and clears practice on session change', async () => {
  const card = {
    id: 'boundary', examId: 'exam', examTitle: 'Algebra final', subject: 'Algebra',
    topicId: 'topic', topicTitle: 'Inequalities', prompt: 'Express at least five using x.', term: 'x ≥ 5',
  };
  const attempt: RecallAttempt = {
    cardId: card.id, card, expectedTerm: card.term, userResponse: 'x > 5',
    evaluation: evaluateRecallAnswer(card.term, 'x > 5', 'code'), mode: 'code', timestamp: NOW, timeSpentMs: 1000,
  };
  const summary: GameSessionSummary = {
    sessionId: 'boundary-session', mode: 'code', examId: card.examId, examTitle: card.examTitle,
    subject: card.subject, startedAt: NOW, endedAt: NOW, ...summarizeRecallAttempts([attempt]),
  };
  const generateContent = vi.fn().mockResolvedValue({
    text: JSON.stringify({ lessons: [{
      attemptRef: 'A1', supportQuote: 'at least five', example: '', explanation: '',
      mnemonic: 'The underline lets the endpoint in.',
      question: 'What inequality includes 5 and all larger x values?',
    }] }),
    inferenceSource: 'in_cloud',
  });
  vi.spyOn(firebaseAIClient, 'getDeviceAvailability').mockResolvedValue('unsupported');
  vi.spyOn(firebaseAIClient, 'createRequest').mockReturnValue({ generateContent, initializeDeviceModel: vi.fn() });
  async function renderSummary(sessionId: string) {
    await act(async () => root.render(
      <GameSessionSummaryView summary={{ ...summary, sessionId }} level={1} storageWarning={null}
        onReplayReview={vi.fn()} onStartNewSession={vi.fn()} onReturnToLobby={vi.fn()} />
    ));
  }

  await renderSummary(summary.sessionId);
  await vi.waitFor(() => expect(container.textContent).toContain('Try a follow-up'));
  const hybrid = 'Analyze with on-device preference and cloud fallback';
  const consent = container.querySelector<HTMLInputElement>('.ai-coach-consent input')!;
  await click(hybrid);
  expect(generateContent).not.toHaveBeenCalled();
  await act(async () => consent.click());
  await click(hybrid);
  expect(consent.checked).toBe(false);
  expect(container.textContent).toContain('Cloud (Firebase reported)');
  expect(container.textContent).toContain('The underline lets the endpoint in.');
  await click('Try a follow-up');
  const practice = container.querySelector('[aria-label="Coach practice"]')!;
  expect(practice.textContent).toContain('What inequality includes 5 and all larger x values?');
  expect(container.textContent).not.toContain(card.term);
  const input = practice.querySelector('input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'x < 5');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click('Check answer');
  expect(practice.querySelector('[role="status"]')?.textContent).toContain('Missed');
  expect(practice.textContent).toContain('less than 5');
  expect(practice.textContent).toContain(card.term);
  expect(generateContent).toHaveBeenCalledOnce();

  await renderSummary('different-session');
  expect(container.querySelector('[aria-label="Coach practice"]')).toBeNull();
  expect(container.textContent).toContain('Rule-Based Fallback');
  await renderSummary(summary.sessionId);
  expect(container.querySelector('.game-summary-breakdown-card')).not.toBeNull();
  expect(container.textContent).not.toContain('The underline lets the endpoint in.');
});

it('conceals the answer during voice recall and grades the recognized transcript', async () => {
  const exam = createNewExam({ title: 'Algebra final', subject: 'x > 0', examDate: '2027-01-05', priority: 'normal' });
  localStorage.setItem(`u_alice_${EXAM_STORAGE_KEY}`, JSON.stringify([{ ...exam, topics: [createNewTopic('x > 0')] }]));
  class SpeechRecognitionStub {
    onresult?: (event: { resultIndex: number; results: unknown[] }) => void;

    start() {
      this.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'x < 0' } }],
      });
    }

    abort() {}
  }
  vi.stubGlobal('SpeechRecognition', SpeechRecognitionStub);
  await act(async () => root.render(<App />));
  await click('Memory GamesArena');
  const voiceOption = [...container.querySelectorAll<HTMLElement>('[role=radio]')]
    .find((option) => option.textContent.includes('Voice Recall'))!;
  await act(async () => voiceOption.click());
  await click('Launch Voice Recall Session');
  const voiceCopy = new Event('copy', { bubbles: true, cancelable: true });
  await act(async () => container.querySelector('.recall-memorization-content')!.dispatchEvent(voiceCopy));
  expect(voiceCopy.defaultPrevented).toBe(true);
  await click('Ready to Speak Now');
  const stage = container.querySelector('.game-stage-container');
  expect(stage?.textContent).not.toContain('x > 0');
  expect(stage?.textContent).toContain('x < 0');
  expect(stage?.querySelector('.recall-memorization-content')).toBeNull();
  await click('Verify Spoken Answer');
  expect(stage?.textContent).toContain('x > 0');
  await click('View Session Results');
  expect(loadSessionHistory().sessions[0]).toMatchObject({
    mode: 'voice', accuracyPercentage: 0, totalXp: 0,
    attempts: [{ evaluation: { grade: 'missed', reason: 'symbol' } }],
  });
});

it('runs a signed-out sample session through the real grader and coach without saving progress', async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  localStorage.setItem(EXAM_STORAGE_KEY, JSON.stringify([createNewExam({
    title: 'Existing guest exam', subject: 'Physics', examDate: '2027-01-05', priority: 'normal',
  })]));
  const generateContent = vi.fn().mockResolvedValue({
    text: JSON.stringify({ lessons: [{
      attemptRef: 'A1', supportQuote: 'at least 5', explanation: '', example: '',
      mnemonic: 'Picture a gate with a floor line that lets the boundary value in.',
      question: 'What inequality includes 5 and all larger x values?',
    }] }),
    inferenceSource: 'in_cloud',
  });
  const createRequest = vi.spyOn(firebaseAIClient, 'createRequest')
    .mockReturnValue({ generateContent, initializeDeviceModel: vi.fn() });
  vi.spyOn(firebaseAIClient, 'getDeviceAvailability').mockResolvedValue('unsupported');
  const readStorage = () => Object.fromEntries(
    Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]),
  );

  await act(async () => root.render(<App />));
  const saved = readStorage();
  await click('Try Interactive Demo');
  expect(container.querySelector('h1')?.textContent).toBe('Sample Study Deck');
  expect(container.querySelector('.game-stage-header__counter')?.textContent).toBe('Card 1 of 2');
  expect(container.textContent).not.toContain('Existing guest exam');

  async function answerCard(term: string) {
    await click('Ready to Recall Now');
    const input = container.querySelector<HTMLInputElement>('#code-recall-input')!;
    expect(container.querySelector('.game-stage-container')?.textContent).not.toContain(
      term === 'x > 5' ? 'x ≥ 5' : term,
    );
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, term);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click('Verify Recall');
  }

  await answerCard('x > 5');
  expect(container.querySelector('.game-phase--evaluating')?.textContent).toContain('Missed');
  await click('Next Recall Card');
  await answerCard('hypotenuse');
  expect(container.querySelector('.game-phase--evaluating')?.textContent).toContain('Exact Synaptic Retrieval');
  expect(container.querySelector('.game-phase--evaluating')?.textContent).not.toContain('XP');
  await click('View Session Results');
  await vi.waitFor(() => expect(container.textContent).toContain('Cognitive Memory Coach'));
  expect(container.querySelector('.game-summary-stats-grid')?.textContent).toContain('50%');
  expect(container.querySelector('.game-summary-stats-grid')?.textContent).not.toContain('XP');
  expect(container.textContent).toContain('Deterministic fallback');

  const hybrid = 'Analyze with on-device preference and cloud fallback';
  await click(hybrid);
  expect(createRequest).not.toHaveBeenCalled();
  const consent = container.querySelector<HTMLInputElement>('.ai-coach-consent input')!;
  await act(async () => consent.click());
  await click(hybrid);
  expect(createRequest).toHaveBeenCalledWith('hybrid', expect.any(AbortSignal));
  expect(generateContent).toHaveBeenCalledOnce();
  expect(consent.checked).toBe(false);
  expect(container.textContent).toContain('Cloud (Firebase reported)');
  await click('Try a follow-up');
  expect(container.querySelector('[aria-label="Coach practice"]')?.textContent)
    .toContain('What inequality includes 5 and all larger x values?');
  await click('Back to coach review');

  await click('Replay 1 to review');
  expect(container.querySelector('.game-stage-header__counter')?.textContent).toBe('Card 1 of 1');
  await answerCard('x >= 5');
  await click('View Session Results');
  expect(container.querySelector('.game-summary-stats-grid')?.textContent).toContain('100%');
  await click('Restart Sample Deck');
  expect(container.querySelector('.game-stage-header__counter')?.textContent).toBe('Card 1 of 2');
  await click('Exit current game session');
  expect(container.textContent).toContain('Try Interactive Demo');
  expect(readStorage()).toEqual(saved);
  expect(generateContent).toHaveBeenCalledOnce();
});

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
