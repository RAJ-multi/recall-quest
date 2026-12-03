import type { TFunction } from 'i18next';
import messageKeys from './messageKeys.json';

const keys: Readonly<Record<string, string>> = messageKeys;

/** Localizes known app messages at render time, including messages saved before localization. */
export function translateMessage(t: TFunction, message: string | null | undefined): string {
  if (!message) return '';
  if (Object.hasOwn(keys, message)) return t(keys[message]);

  const sent = /^A verification link was sent to (.+)\. Please check your inbox to confirm your account\.$/.exec(message);
  if (sent) return t('messages.verificationLinkSent', { email: sent[1] });
  const reset = /^Password reset link sent to (.+)\. Check your email to proceed\.$/.exec(message);
  if (reset) return t('messages.passwordResetLinkSent', { email: reset[1] });
  const resent = /^Verification email resent to (.+)\. Please check your inbox\.$/.exec(message);
  if (resent) return t('messages.verificationEmailResent', { email: resent[1] });
  const trend = /^([+-]?\d+)% vs (first half|earlier sessions)$/.exec(message);
  if (trend) {
    return t(trend[2] === 'first half' ? 'messages.accuracyTrendFirstHalf' : 'messages.accuracyTrendEarlierSessions', {
      change: Number(trend[1]),
    });
  }
  const recognition = /^Recognition error: (.+)$/.exec(message);
  if (recognition) return t('messages.speechRecognitionError', { reason: recognition[1] });
  return message;
}
