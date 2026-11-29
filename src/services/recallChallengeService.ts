import type { ExamItem, SyllabusTopic } from '../types/exam.ts';
import type { RecallChallengeCard } from '../types/game.ts';

/**
 * Extracts distinct key concepts/terms from a topic's title and notes.
 * If parenthetical terms or key phrases exist, unpacks them into focused recall items.
 */
function extractCardsFromTopic(exam: ExamItem, topic: SyllabusTopic): RecallChallengeCard[] {
  const cards: RecallChallengeCard[] = [];
  const baseTitle = topic.title.trim();

  // Check if topic title contains parentheses like "Long-Term Potentiation (NMDA & AMPA Receptor Trafficking)"
  const parenMatch = baseTitle.match(/^(.*?)\s*\((.*?)\)$/);

  if (parenMatch) {
    const mainConcept = parenMatch[1].trim();
    const subConcept = parenMatch[2].trim();

    cards.push({
      id: `${topic.id}-primary`,
      examId: exam.id,
      examTitle: exam.title,
      subject: exam.subject,
      topicId: topic.id,
      topicTitle: topic.title,
      prompt: `Recall the core process for: ${exam.subject}`,
      term: mainConcept,
      contextNotes: subConcept ? `Associated mechanisms: ${subConcept}` : topic.notes,
      keyPoints: topic.notes ? [topic.notes] : undefined,
    });

    if (subConcept.length > 2) {
      cards.push({
        id: `${topic.id}-sub`,
        examId: exam.id,
        examTitle: exam.title,
        subject: exam.subject,
        topicId: topic.id,
        topicTitle: topic.title,
        prompt: `Recall the key components/receptors in: ${mainConcept}`,
        term: subConcept,
        contextNotes: topic.notes ?? `Part of ${mainConcept} in ${exam.title}`,
      });
    }
  } else {
    // Standard single concept topic
    cards.push({
      id: `${topic.id}-main`,
      examId: exam.id,
      examTitle: exam.title,
      subject: exam.subject,
      topicId: topic.id,
      topicTitle: topic.title,
      prompt: `Recall the target topic in ${exam.subject}:`,
      term: baseTitle,
      contextNotes: topic.notes ?? `Key curriculum topic for ${exam.title}`,
    });
  }

  // If topic has rich notes with high-yield concepts, extract a bonus concept card
  if (topic.notes && topic.notes.length > 15) {
    // Check for phrases like "Focus on calcium influx mechanisms."
    const focusMatch = topic.notes.match(/focus on\s+([^.]+)/i);
    if (focusMatch && focusMatch[1].trim().length > 3) {
      const focusConcept = focusMatch[1].trim();
      cards.push({
        id: `${topic.id}-focus`,
        examId: exam.id,
        examTitle: exam.title,
        subject: exam.subject,
        topicId: topic.id,
        topicTitle: topic.title,
        prompt: `Recall the high-yield focus area for ${baseTitle}:`,
        term: focusConcept,
        contextNotes: topic.notes,
      });
    }
  }

  return cards;
}

/**
 * Generates a deck of RecallChallengeCards for a selected exam and optional topic.
 * Pure function: reads from existing exam models, never modifies or duplicates storage records.
 */
export function generateChallengeDeck(
  exams: ExamItem[],
  selectedExamId: string,
  selectedTopicId?: string,
  limit: number = 5
): RecallChallengeCard[] {
  const targetExam = exams.find((e) => e.id === selectedExamId);
  if (!targetExam || !targetExam.topics || targetExam.topics.length === 0) {
    return [];
  }

  let relevantTopics = targetExam.topics;
  if (selectedTopicId && selectedTopicId !== 'all') {
    const singleTopic = targetExam.topics.find((t) => t.id === selectedTopicId);
    if (singleTopic) {
      relevantTopics = [singleTopic];
    }
  }

  const allCards: RecallChallengeCard[] = [];
  for (const topic of relevantTopics) {
    const extracted = extractCardsFromTopic(targetExam, topic);
    allCards.push(...extracted);
  }

  if (allCards.length === 0) {
    return [];
  }

  // Pseudo-random deterministic shuffle to present variety across sessions
  const shuffled = [...allCards].sort(() => Math.random() - 0.5);

  return shuffled.slice(0, Math.max(1, limit));
}

