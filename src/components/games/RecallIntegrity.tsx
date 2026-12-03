import { useLayoutEffect, useRef, type ComponentPropsWithoutRef, type ReactNode, type RefObject } from 'react';
import { useI18n } from '../../i18n/useI18n.ts';

export function RecallIntegrityNotice({ visible }: { visible: boolean }) {
  const { t } = useI18n();
  return <p className="recall-integrity-notice" role="status">{visible ? t('recallIntegrity.clipboardDisabled') : ''}</p>;
}

export function MemorizationContent({ children, onBlocked }: { children: ReactNode; onBlocked: () => void }) {
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const doc = content.ownerDocument;

    const block = (event: Event) => {
      event.preventDefault();
      onBlocked();
    };

    const blockProtectedTransfer = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && content.contains(target)) {
        block(event);
        return;
      }

      // Browsers can target the body for copies from a document selection.
      // A text field has its own selection, independent of that document range.
      if (target instanceof Element && target.closest('input, textarea, [contenteditable]:not([contenteditable="false"])')) return;
      const selection = doc.getSelection();
      if (!selection || selection.isCollapsed) return;
      for (let index = 0; index < selection.rangeCount; index++) {
        if (selection.getRangeAt(index).intersectsNode(content)) {
          block(event);
          return;
        }
      }
    };

    const transfers = ['copy', 'cut', 'dragstart'];
    content.addEventListener('selectstart', block);
    for (const event of transfers) doc.addEventListener(event, blockProtectedTransfer, true);
    return () => {
      content.removeEventListener('selectstart', block);
      for (const event of transfers) doc.removeEventListener(event, blockProtectedTransfer, true);
    };
  }, [onBlocked]);

  return (
    <div
      className="recall-memorization-content"
      tabIndex={-1}
      draggable={false}
      ref={contentRef}
      onDoubleClick={onBlocked}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.altKey) return;
        const key = event.key.toLowerCase();
        const copyOrCut = (event.ctrlKey || event.metaKey) && (key === 'c' || key === 'x');
        if (copyOrCut || (event.ctrlKey && key === 'insert') || (event.shiftKey && key === 'delete')) {
          event.preventDefault();
          onBlocked();
        }
      }}
    >
      {children}
    </div>
  );
}

const transferredInputTypes = new Set(['insertFromPaste', 'insertFromPasteAsQuotation', 'insertFromDrop', 'insertFromYank']);
const isTransferredInput = (event: Event) => 'inputType' in event && transferredInputTypes.has(event.inputType as string);

interface RecallAnswerInputProps extends Omit<ComponentPropsWithoutRef<'input'>, 'value' | 'onChange'> {
  value: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  onValueChange: (value: string) => void;
  onBlocked: () => void;
}

export function RecallAnswerInput({ inputRef, onBlocked, onValueChange, value, readOnly, ...props }: RecallAnswerInputProps) {
  const localRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? localRef;

  useLayoutEffect(() => {
    const input = ref.current;
    if (!input || readOnly) return;
    // Use the native event so inputType distinguishes transfers from typing and IME composition.
    const beforeInput = (event: InputEvent) => {
      if (!isTransferredInput(event)) return;
      event.preventDefault();
      onBlocked();
    };
    input.addEventListener('beforeinput', beforeInput);
    return () => input.removeEventListener('beforeinput', beforeInput);
  }, [onBlocked, readOnly, ref]);

  function blockTransfer(event: { preventDefault: () => void }) {
    event.preventDefault();
    onBlocked();
  }

  return (
    <input
      dir="auto"
      {...props}
      ref={ref}
      value={value}
      readOnly={readOnly}
      onPaste={readOnly ? undefined : blockTransfer}
      onDragOver={readOnly ? undefined : (event) => event.preventDefault()}
      onDrop={readOnly ? undefined : blockTransfer}
      onKeyDown={(event) => {
        if (readOnly || event.nativeEvent.isComposing || event.altKey) return;
        const paste = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v';
        if (paste || (event.shiftKey && event.key === 'Insert')) blockTransfer(event);
      }}
      onChange={(event) => {
        // Some input events arrive without a cancelable beforeinput.
        if (!readOnly && isTransferredInput(event.nativeEvent)) {
          event.currentTarget.value = value;
          onBlocked();
        } else if (!readOnly) {
          onValueChange(event.currentTarget.value);
        }
      }}
    />
  );
}
