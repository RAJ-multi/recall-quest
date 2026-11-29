import type { SpeechErrorType } from '../types/game.ts';

// TypeScript declarations for window speech recognition
interface IWindowWithSpeech extends Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}

/**
 * Checks if the current browser environment supports the Web Speech API.
 */
export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as IWindowWithSpeech;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

/**
 * Returns diagnostic information about speech recognition support.
 */
export function getSpeechSupportDetails(): {
  supported: boolean;
  engineName: string;
  notice?: string;
} {
  if (typeof window === 'undefined') {
    return { supported: false, engineName: 'none', notice: 'Server/non-DOM environment.' };
  }

  const win = window as unknown as IWindowWithSpeech;
  if (win.SpeechRecognition) {
    return {
      supported: true,
      engineName: 'Standard SpeechRecognition',
    };
  }

  if (win.webkitSpeechRecognition) {
    return {
      supported: true,
      engineName: 'WebKit SpeechRecognition (Chrome/Edge/Safari)',
    };
  }

  // Detect browser for tailored troubleshooting message
  const userAgent = navigator.userAgent.toLowerCase();
  let advice =
    'Your current browser does not support the Web Speech Recognition API. We recommend Chrome, Edge, Brave, or Safari for voice recall, or you can switch to Code Recall (typing mode).';

  if (userAgent.includes('firefox')) {
    advice =
      'Mozilla Firefox does not natively enable SpeechRecognition by default. Please use Google Chrome, Microsoft Edge, or switch to Code Recall (typing mode).';
  }

  return {
    supported: false,
    engineName: 'unsupported',
    notice: advice,
  };
}

export interface SpeechSessionHandlers {
  onResult: (transcript: string, isFinal: boolean) => void;
  onError: (type: SpeechErrorType, message: string) => void;
  onEnd: () => void;
  onStart?: () => void;
}

/**
 * Creates and starts a speech recognition instance.
 * Returns a teardown function to safely stop recognition.
 */
export function startSpeechRecognitionSession(handlers: SpeechSessionHandlers): () => void {
  if (!isSpeechRecognitionSupported()) {
    handlers.onError(
      'unsupported',
      'Web Speech API is not supported in this browser. Please use keyboard typing mode.'
    );
    handlers.onEnd();
    return () => {};
  }

  const win = window as unknown as IWindowWithSpeech;
  const SpeechConstructor = win.SpeechRecognition || win.webkitSpeechRecognition;

  let recognition: any;
  try {
    recognition = new SpeechConstructor();
  } catch (err) {
    console.error('[RecallQuest] SpeechRecognition instantiation failed:', err);
    handlers.onError('unknown', 'Failed to initialize speech recognition engine.');
    handlers.onEnd();
    return () => {};
  }

  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
  recognition.maxAlternatives = 1;

  let hasEnded = false;

  recognition.onstart = () => {
    if (handlers.onStart) handlers.onStart();
  };

  recognition.onresult = (event: any) => {
    let interim = '';
    let final = '';

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      const item = event.results[i];
      if (item.isFinal) {
        final += item[0].transcript;
      } else {
        interim += item[0].transcript;
      }
    }

    if (final) {
      handlers.onResult(final.trim(), true);
    } else if (interim) {
      handlers.onResult(interim.trim(), false);
    }
  };

  recognition.onerror = (event: any) => {
    let errorType: SpeechErrorType = 'unknown';
    let userMsg = 'Speech recognition error occurred.';

    switch (event.error) {
      case 'not-allowed':
      case 'service-not-allowed':
        errorType = 'not-allowed';
        userMsg =
          'Microphone permission was denied. Please allow microphone access in your browser address bar.';
        break;
      case 'no-speech':
        errorType = 'no-speech';
        userMsg = 'No speech detected. Speak clearly into your microphone.';
        break;
      case 'audio-capture':
        errorType = 'audio-capture';
        userMsg = 'No microphone device found or microphone is busy in another app.';
        break;
      case 'network':
        errorType = 'network';
        userMsg = 'Network connectivity issue reaching speech recognition service.';
        break;
      case 'aborted':
        errorType = 'aborted';
        userMsg = 'Voice recognition was stopped.';
        break;
      default:
        userMsg = `Recognition error: ${event.error || 'unknown'}`;
    }

    handlers.onError(errorType, userMsg);
  };

  recognition.onend = () => {
    if (!hasEnded) {
      hasEnded = true;
      handlers.onEnd();
    }
  };

  try {
    recognition.start();
  } catch (startErr) {
    console.warn('[RecallQuest] SpeechRecognition start failed:', startErr);
    handlers.onError('unknown', 'Could not start microphone listener.');
    handlers.onEnd();
  }

  return () => {
    if (!hasEnded) {
      hasEnded = true;
      try {
        recognition.abort();
      } catch {
        // ignore abort errors on teardown
      }
    }
  };
}

