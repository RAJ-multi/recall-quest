import type { TFunction } from 'i18next';
import { translateMessage } from '../i18n/translateMessage.ts';
import type { ReactNode } from 'react';
import type { PriorityLevel, ExamCountdown } from '../types/exam.ts';
import { Badge } from '../components/common/Badge.tsx';
import { ClockIcon } from '../components/common/Icons.tsx';

export function getPriorityBadge(priority: PriorityLevel, t: TFunction): ReactNode {
  switch (priority) {
    case 'high':
      return <Badge variant="rose" size="sm">{translateMessage(t, 'High Priority')}</Badge>;
    case 'medium':
      return <Badge variant="amber" size="sm">{translateMessage(t, 'Moderate')}</Badge>;
    case 'normal':
      return <Badge variant="violet" size="sm">{translateMessage(t, 'Normal')}</Badge>;
  }
}

export function getCountdownBadge(countdown: ExamCountdown, t: TFunction): ReactNode {
  switch (countdown.urgency) {
    case 'urgent':
      return (
        <span className="countdown-pill countdown-pill--urgent" title={countdown.label}>
          <ClockIcon size={13} />
          <span>{countdown.label}</span>
        </span>
      );
    case 'warning':
      return (
        <span className="countdown-pill countdown-pill--warning" title={countdown.label}>
          <ClockIcon size={13} />
          <span>{countdown.label}</span>
        </span>
      );
    case 'normal':
      return (
        <span className="countdown-pill countdown-pill--normal" title={countdown.label}>
          <ClockIcon size={13} />
          <span>{countdown.label}</span>
        </span>
      );
    case 'past':
      return (
        <span className="countdown-pill countdown-pill--past" title={translateMessage(t, 'Exam date has passed')}>
          <ClockIcon size={13} />
          <span>{translateMessage(t, 'Concluded')}</span>
        </span>
      );
  }
}

