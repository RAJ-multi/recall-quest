export type PriorityLevel = 'high' | 'medium' | 'normal';

export interface SyllabusTopic {
  id: string;
  title: string;
  completed: boolean;
  estimatedCards?: number;
  notes?: string;
  completedAt?: string;
  createdAt: string;
}

export interface ExamItem {
  id: string;
  title: string;
  subject: string;
  examDate: string; // YYYY-MM-DD
  examTime?: string; // HH:mm (24h)
  priority: PriorityLevel;
  topics: SyllabusTopic[];
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CountdownUrgency = 'urgent' | 'warning' | 'normal' | 'past';

export interface ExamCountdown {
  days: number;
  hours: number;
  minutes: number;
  isPast: boolean;
  isToday: boolean;
  label: string;
  urgency: CountdownUrgency;
}

export interface ExamFormData {
  title: string;
  subject: string;
  examDate: string;
  examTime?: string;
  priority: PriorityLevel;
}

export interface TopicFormData {
  title: string;
  estimatedCards?: number;
  notes?: string;
}

