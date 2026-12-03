// @vitest-environment jsdom

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CodeRecallGame } from './CodeRecallGame.tsx';
import type { RecallChallengeCard } from '../../types/game.ts';

const target = '答え';
const studyNotes = 'This context is for memorization only.';
const notice = 'Recall from memory — clipboard input is disabled during this challenge.';
const card: RecallChallengeCard = {
  id: 'integrity-card',
  examId: 'integrity-exam',
  examTitle: 'Language study',
  subject: 'Language',
  topicId: 'integrity-topic',
  topicTitle: 'Recall test',
  term: target,
  prompt: `Remember the word ${target}`,
  contextNotes: studyNotes,
};

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const onComplete = vi.fn();

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  onComplete.mockClear();
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(
    <>
      <p id="outside-text">Ordinary selectable text</p>
      <textarea aria-label="Unprotected note" />
      <CodeRecallGame deck={[card]} memorizeSeconds={3} onSessionComplete={onComplete} onCancel={() => {}} />
    </>,
  ));
});

afterEach(async () => {
  window.getSelection()?.removeAllRanges();
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function dispatch(target: EventTarget, event: Event) {
  await act(async () => { target.dispatchEvent(event); });
  return event.defaultPrevented;
}

const transfer = (name: string) => new Event(name, { bubbles: true, cancelable: true });
const protectedContent = () => container.querySelector<HTMLElement>('.recall-memorization-content')!;
const answer = () => container.querySelector<HTMLInputElement>('#code-recall-input')!;

function selectContents(node: Node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
}

async function changeAnswer(value: string, inputType: string, isComposing = false) {
  const input = answer();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, isComposing }));
  });
}

async function skipMemorization() {
  const button = container.querySelector<HTMLButtonElement>('.game-phase--memorize button')!;
  await act(async () => button.click());
}

describe('active recall integrity', () => {
  it('protects memorization content and crossing selections without restarting the countdown', async () => {
    expect(protectedContent().textContent).toContain(target);
    await act(async () => vi.advanceTimersByTime(1000));
    expect(container.querySelector('.game-phase__timer-display')?.textContent).toContain('2s');

    for (const event of ['selectstart', 'copy', 'cut', 'dragstart']) {
      expect(await dispatch(protectedContent().querySelector('h2')!, transfer(event)), event).toBe(true);
    }
    expect(await dispatch(protectedContent(), new KeyboardEvent('keydown', {
      key: 'c', metaKey: true, bubbles: true, cancelable: true,
    }))).toBe(true);
    expect(container.querySelector('.recall-integrity-notice')?.textContent).toBe(notice);

    selectContents(container);
    expect(await dispatch(document.body, transfer('copy'))).toBe(true);
    expect(await dispatch(container.querySelector('textarea')!, transfer('copy'))).toBe(false);
    selectContents(container.querySelector('#outside-text')!);
    expect(await dispatch(document.body, transfer('copy'))).toBe(false);

    await act(async () => vi.advanceTimersByTime(2000));
    expect(answer()).toBeTruthy();
    expect(protectedContent()).toBeNull();
    expect(container.querySelector('.game-stage-container')?.textContent).not.toContain(target);
    expect(container.textContent).not.toContain(studyNotes);
  });

  it('blocks paste and drop, preserves typing and IME input, and applies normal grading', async () => {
    await skipMemorization();
    await changeAnswer('a', 'insertText');
    expect(answer().value).toBe('a');

    for (const event of ['paste', 'drop']) {
      expect(await dispatch(answer(), transfer(event)), event).toBe(true);
    }
    for (const shortcut of [{ key: 'v', ctrlKey: true }, { key: 'V', metaKey: true, shiftKey: true }, { key: 'Insert', shiftKey: true }]) {
      expect(await dispatch(answer(), new KeyboardEvent('keydown', { ...shortcut, bubbles: true, cancelable: true }))).toBe(true);
    }
    for (const inputType of ['insertFromPaste', 'insertFromPasteAsQuotation', 'insertFromDrop']) {
      expect(await dispatch(answer(), new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType }))).toBe(true);
      await changeAnswer('injected answer', inputType);
      expect(answer().value).toBe('a');
    }
    expect(container.querySelector('.recall-integrity-notice')?.textContent).toBe(notice);
    expect(await dispatch(answer(), new KeyboardEvent('keydown', {
      key: 'v', ctrlKey: true, isComposing: true, bubbles: true, cancelable: true,
    }))).toBe(false);
    expect(await dispatch(answer(), new InputEvent('beforeinput', {
      bubbles: true, cancelable: true, inputType: 'insertCompositionText', isComposing: true,
    }))).toBe(false);
    await changeAnswer(target, 'insertCompositionText', true);
    await changeAnswer(target, 'insertText');
    expect(answer().value).toBe(target);
    await act(async () => vi.advanceTimersByTime(1000));
    await act(async () => answer().form!.requestSubmit());
    expect(container.querySelector('.recall-integrity-notice')).toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>('.game-phase--evaluating .btn--primary')!.click());
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({
      correctCount: 1,
      totalXp: 50,
      attempts: [expect.objectContaining({ timeSpentMs: 1000, userResponse: target })],
    }));
  });

  it('allows unprotected clipboard and drop events while the exercise is active', async () => {
    const note = container.querySelector('textarea')!;
    for (const event of ['paste', 'cut', 'copy', 'drop']) {
      expect(await dispatch(note, transfer(event)), event).toBe(false);
      expect(await dispatch(container.querySelector('#outside-text')!, transfer(event)), event).toBe(false);
    }
    await skipMemorization();
    expect(await dispatch(note, new InputEvent('beforeinput', {
      bubbles: true, cancelable: true, inputType: 'insertFromPaste',
    }))).toBe(false);
    expect(container.querySelector('.recall-integrity-notice')?.textContent).toBe('');
  });
});
