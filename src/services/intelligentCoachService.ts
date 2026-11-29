import type { ChatMessage, ChatActionSuggestion } from '../types/chat.ts';
import type { StudentLearningContext } from './learningContextService.ts';

export interface CoachReply {
  content: string;
  suggestedActions: ChatActionSuggestion[];
}

/**
 * Intelligent client-side coaching engine that synthesizes the student's
 * real exams, spaced repetition due items, analytics, and weak topics into
 * conversational, context-aware responses.
 */
export class IntelligentStudyCoach {
  /**
   * Generates a welcome opening for a newly initiated chat session.
   */
  public generateWelcomeMessage(
    conversationId: string,
    ctx: StudentLearningContext
  ): ChatMessage {
    const totalDue = ctx.srs.dueTodayCount + ctx.srs.overdueCount;
    let greeting = `Hello! I am your **Recall Quest AI Learning Coach**.`;

    const suggestions: ChatActionSuggestion[] = [];

    if (totalDue > 0) {
      greeting += ` You have **${totalDue} concepts due for recall** today${
        ctx.srs.overdueCount > 0 ? ` (including **${ctx.srs.overdueCount} overdue**)` : ''
      }. Reviewing them now will optimize memory consolidation.`;
      suggestions.push({
        label: `Start Smart Review (${totalDue} cards)`,
        actionType: 'start_srs_review',
      });
    } else if (ctx.mostUrgentExam) {
      greeting += ` Your queue is clear today! Your most imminent exam is **${ctx.mostUrgentExam.title}** (${ctx.mostUrgentExam.countdownLabel}).`;
      suggestions.push({
        label: `Review ${ctx.mostUrgentExam.subject} Syllabus`,
        actionType: 'view_exam',
        targetId: ctx.mostUrgentExam.id,
      });
    } else {
      greeting += ` All your review queues are current and your study streak is at **${ctx.streakDays} days**. How can I help you prepare today?`;
    }

    if (ctx.analytics.weakTopics.length > 0) {
      suggestions.push({
        label: `Analyze Weak Topics (${ctx.analytics.weakTopics.length})`,
        actionType: 'quick_prompt',
        targetId: 'What are my current weak topics and how should I practice them?',
      });
    }

    suggestions.push({
      label: 'Recommended Study Plan',
      actionType: 'quick_prompt',
      targetId: 'What should my study focus be for today?',
    });

    return {
      id: `msg-${Date.now()}-welcome`,
      conversationId,
      sender: 'assistant',
      content: greeting,
      timestamp: new Date().toISOString(),
      suggestedActions: suggestions,
    };
  }

  /**
   * Processes a user question and generates an intelligent, actionable reply.
   */
  public async respondToUser(
    userText: string,
    ctx: StudentLearningContext
  ): Promise<CoachReply> {
    // Brief artificial processing delay for natural feel without freezing UI
    await new Promise((resolve) => setTimeout(resolve, 300));

    const query = userText.toLowerCase().trim();
    const actions: ChatActionSuggestion[] = [];

    // 1. Weak Topics & Struggle Analysis
    if (
      query.includes('weak') ||
      query.includes('struggle') ||
      query.includes('difficult') ||
      query.includes('mistake') ||
      query.includes('accuracy')
    ) {
      if (ctx.analytics.weakTopics.length === 0) {
        return {
          content: `Great news! You currently have **no flagged weak topics**. Across your **${ctx.analytics.totalSessions} recall sessions**, your overall accuracy is **${ctx.analytics.overallAccuracy}%** with **${ctx.analytics.masteredConceptsCount} concepts fully mastered**.\n\nKeep reviewing your daily spaced repetition queue to maintain this retention!`,
          suggestedActions: [
            { label: 'Check Spaced Review Queue', actionType: 'start_srs_review' },
            { label: 'View Analytics Overview', actionType: 'navigate_tab', targetId: 'progress' },
          ],
        };
      }

      const list = ctx.analytics.weakTopics
        .map(
          (w) =>
            `- **${w.topicTitle}** (${w.examTitle}): **${w.accuracy}% accuracy** — *${w.reason}*`
        )
        .join('\n');

      return {
        content: `### 🎯 Targeted Weak Topic Diagnosis\n\nBased on your active recall sessions, these topics are experiencing the most retrieval interference:\n\n${list}\n\n**Coach's Technique:** When reviewing these topics, use **Dual-Coding / Method of Loci**: associate the technical term with an exaggerated physical landmark in your room before typing.`,
        suggestedActions: [
          { label: 'Go to Progress & Mastery', actionType: 'navigate_tab', targetId: 'progress' },
          { label: 'Open Arena for Practice', actionType: 'navigate_tab', targetId: 'games' },
        ],
      };
    }

    // 2. What should I study / Today's Focus
    if (
      query.includes('what should i study') ||
      query.includes('focus') ||
      query.includes('plan') ||
      query.includes('today') ||
      query.includes('priority')
    ) {
      const totalDue = ctx.srs.dueTodayCount + ctx.srs.overdueCount;
      let text = `### 📋 Your Personalized Study Roadmap for Today\n\n`;

      if (totalDue > 0) {
        text += `1. **Clear Due Recall Queue (Top Priority):** You have **${totalDue} concepts** waiting in spaced repetition. Resolving them now takes ~${Math.max(
          1,
          Math.round((totalDue * 20) / 60)
        )} minutes and prevents memory decay.\n`;
        actions.push({
          label: `Start Smart Review (${totalDue} cards)`,
          actionType: 'start_srs_review',
        });
      } else {
        text += `1. **Spaced Repetition Status:** ✅ All clear! Zero overdue cards.\n`;
      }

      if (ctx.mostUrgentExam) {
        text += `2. **Exam Milestone:** **${ctx.mostUrgentExam.title}** is approaching (**${ctx.mostUrgentExam.countdownLabel}**). Recommend a **${ctx.settings.sprintDurationMinutes}-minute focus sprint** in **${ctx.settings.preferredMode === 'code' ? 'Code Recall (Typing)' : 'Voice Recall'}** mode.\n`;
        actions.push({
          label: `Open ${ctx.mostUrgentExam.title}`,
          actionType: 'view_exam',
          targetId: ctx.mostUrgentExam.id,
        });
      }

      if (ctx.analytics.weakTopics.length > 0) {
        text += `3. **Reinforce Weak Points:** Revisit **"${ctx.analytics.weakTopics[0].topicTitle}"** before starting new syllabus items.\n`;
      }

      return {
        content: text,
        suggestedActions: actions,
      };
    }

    // 3. Exams & Schedule Inquiries
    if (
      query.includes('exam') ||
      query.includes('syllabus') ||
      query.includes('test') ||
      query.includes('schedule')
    ) {
      if (ctx.activeExams.length === 0) {
        return {
          content: `You haven't registered any upcoming examinations yet. Adding exams with their syllabi allows me to generate personalized countdown schedules and recall cards!`,
          suggestedActions: [
            { label: 'Go to My Exams', actionType: 'navigate_tab', targetId: 'exams' },
          ],
        };
      }

      const examList = ctx.activeExams
        .map(
          (e) =>
            `- **${e.title}** (${e.subject}): **${e.countdownLabel}** • ${e.completedTopicsCount}/${e.topicsCount} syllabus topics completed`
        )
        .join('\n');

      return {
        content: `### 📚 Your Registered Examinations\n\n${examList}\n\nWould you like to drill a specific syllabus topic in the Memory Games Arena?`,
        suggestedActions: [
          { label: 'Manage Syllabi', actionType: 'navigate_tab', targetId: 'exams' },
          { label: 'Launch Game Arena', actionType: 'navigate_tab', targetId: 'games' },
        ],
      };
    }

    // 4. Memory Techniques / Mnemonics Advice
    if (
      query.includes('mnemonic') ||
      query.includes('memory') ||
      query.includes('technique') ||
      query.includes('how to remember') ||
      query.includes('loci') ||
      query.includes('palace')
    ) {
      return {
        content: `### 🧠 Cognitive Neuro-Encoding Strategies\n\nHere are 3 evidence-based mnemonic techniques tailored for Recall Quest challenges:\n\n1. **Method of Loci (Memory Palace):** Anchor technical terms along a familiar mental journey (e.g. your front door $\\rightarrow$ hallway $\\rightarrow$ kitchen). Place exaggerated, sensory-rich mental objects at each stop.\n2. **Phonetic Rhyme Bridging:** For obscure technical terms, link the unusual suffix to an everyday rhyming word (e.g. *"Golgi Apparatus"* $\\rightarrow$ *"Golden Apples on an apparatus"*).\n3. **First-Letter Acronym Anchoring:** Compress multi-word concepts into punchy 3-5 letter words for rapid unrolling under exam pressure.\n\nWhich subject would you like to build an example mnemonic for?`,
        suggestedActions: [
          { label: 'Test in Code Recall', actionType: 'navigate_tab', targetId: 'games' },
          { label: 'What should I study today?', actionType: 'quick_prompt', targetId: 'What should my study focus be for today?' },
        ],
      };
    }

    // 5. Spaced Repetition / SM-2 System Queries
    if (
      query.includes('spaced') ||
      query.includes('repetition') ||
      query.includes('srs') ||
      query.includes('sm-2') ||
      query.includes('interval')
    ) {
      return {
        content: `### ⚡ Spaced Repetition (SM-2) Intelligence\n\nRecall Quest calculates review dates using a modified **SM-2 algorithm**:\n\n- **Graduation curve:** Successful recalls expand from **1 day $\\rightarrow$ 3 days $\\rightarrow$ 6 days $\\rightarrow$ interval $\\times$ Ease Factor**.\n- **Overdue bonus:** If you recall a delayed card accurately, the algorithm rewards your durability by expanding future intervals.\n- **Lapse protection:** A failed card resets to 1 day for prompt re-consolidation without penalizing your entire exam history.\n\nCurrently, you have **${ctx.srs.dueTodayCount} due today** and **${ctx.srs.overdueCount} overdue cards**.`,
        suggestedActions: [
          { label: 'Review Due Cards Now', actionType: 'start_srs_review' },
          { label: 'Inspect Full SRS Schedule', actionType: 'navigate_tab', targetId: 'progress' },
        ],
      };
    }

    // 6. Default Fallback Synthesis
    const fallbackText = `I understand your question: "*${userText}*".\n\nAs your **Recall Quest Learning Coach**, I monitor your **${ctx.totalExams} exams**, **${ctx.analytics.totalSessions} recall sessions**, and **${ctx.srs.totalTrackedConcepts} scheduled memory cards**.\n\nHere is your current status:\n- **Study Streak:** ${ctx.streakDays} days\n- **Mastery Accuracy:** ${ctx.analytics.overallAccuracy}%\n- **Queue Due Today:** ${ctx.srs.dueTodayCount + ctx.srs.overdueCount} cards\n\nWhat specific topic or technique would you like to explore next?`;

    return {
      content: fallbackText,
      suggestedActions: [
        { label: 'What should I study today?', actionType: 'quick_prompt', targetId: 'What should my study focus be for today?' },
        { label: 'Analyze Weak Topics', actionType: 'quick_prompt', targetId: 'What are my current weak topics and how should I practice them?' },
        { label: 'Start Smart Review', actionType: 'start_srs_review' },
      ],
    };
  }
}

export const intelligentCoachService = new IntelligentStudyCoach();
