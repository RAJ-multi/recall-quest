import { useState, useMemo, useLayoutEffect, useRef } from 'react';
import type { NavTabId } from '../layout/Sidebar.tsx';
import type { ExamItem } from '../../types/exam.ts';
import type { SrsQueueSummary, SrsDeckOptions } from '../../types/srs.ts';
import type { AppSettings } from '../../types/settings.ts';
import type {
  StoredChatData,
  ChatConversation,
  ChatMessage,
  ChatActionSuggestion,
} from '../../types/chat.ts';
import {
  loadStoredChats,
  getEffectiveChatKey,
  persistChatReply,
  CHAT_HISTORY_CLEARED,
  saveStoredChats,
  createNewConversation,
  appendChatMessage,
  deleteConversation,
} from '../../services/chatStorage.ts';
import { compileStudentLearningContext } from '../../services/learningContextService.ts';
import { intelligentCoachService } from '../../services/intelligentCoachService.ts';
import { soundEffects } from '../../services/soundEffectsService.ts';
import { ChatFloatingTrigger } from './ChatFloatingTrigger.tsx';
import { ChatDrawer } from './ChatDrawer.tsx';

interface StudyCoachAssistantProps {
  exams: ExamItem[];
  srsSummary: SrsQueueSummary;
  settings: AppSettings;
  onNavigateTab: (tab: NavTabId) => void;
  onStartSrsReview: (options?: SrsDeckOptions) => void;
  onSelectExam?: (examId: string) => void;
}

export function StudyCoachAssistant({
  exams,
  srsSummary,
  settings,
  onNavigateTab,
  onStartSrsReview,
  onSelectExam,
}: StudyCoachAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [chatData, setChatData] = useState<StoredChatData>(() => {
    return loadStoredChats().data;
  });
  const [isThinking, setIsThinking] = useState(false);

  const pending = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    const key = getEffectiveChatKey();
    function invalidate() {
      if (getEffectiveChatKey() !== key) return;
      pending.current?.abort();
      pending.current = null;
      setIsThinking(false);
      setIsOpen(false);
      setChatData(loadStoredChats().data);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === null || (event.key === key && event.newValue === null)) invalidate();
    }
    window.addEventListener(CHAT_HISTORY_CLEARED, invalidate);
    window.addEventListener('storage', onStorage);
    return () => {
      pending.current?.abort();
      window.removeEventListener(CHAT_HISTORY_CLEARED, invalidate);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Compile real learning context
  const context = useMemo(() => {
    return compileStudentLearningContext(exams, srsSummary, settings);
  }, [exams, srsSummary, settings]);

  const conversationList: ChatConversation[] = useMemo(() => {
    return Object.values(chatData.conversations).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [chatData.conversations]);

  const activeConversationId = chatData.activeConversationId;
  const activeConversation = activeConversationId
    ? chatData.conversations[activeConversationId] ?? null
    : null;

  const currentMessages: ChatMessage[] = useMemo(() => {
    if (!activeConversationId) return [];
    return chatData.messages[activeConversationId] ?? [];
  }, [chatData.messages, activeConversationId]);

  // Handle creating a new conversation
  const handleNewConversation = () => {
    const newConv = createNewConversation('Study Assistant');
    const welcomeMsg = intelligentCoachService.generateWelcomeMessage(newConv.id, context);

    const nextData: StoredChatData = {
      ...chatData,
      conversations: {
        ...chatData.conversations,
        [newConv.id]: {
          ...newConv,
          lastMessagePreview: welcomeMsg.content.slice(0, 60),
          messageCount: 1,
        },
      },
      messages: {
        ...chatData.messages,
        [newConv.id]: [welcomeMsg],
      },
      activeConversationId: newConv.id,
      updatedAt: new Date().toISOString(),
    };

    setChatData(nextData);
    saveStoredChats(nextData);
    soundEffects.playClick();
  };

  const handleOpenDrawer = () => {
    soundEffects.playClick();
    if (conversationList.length === 0) {
      handleNewConversation();
    }
    setIsOpen(true);
  };

  const handleSelectConversation = (id: string) => {
    setChatData((prev) => {
      const next = { ...prev, activeConversationId: id };
      saveStoredChats(next);
      return next;
    });
    soundEffects.playClick();
  };

  const handleDeleteConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = deleteConversation(chatData, id);
    setChatData(updated);
    soundEffects.playClick();
  };

  const handleSendMessage = async (userText: string) => {
    if (pending.current && !pending.current.signal.aborted) return;
    const request = new AbortController();
    pending.current = request;
    const ownerKey = getEffectiveChatKey();
    let targetConvId = activeConversationId;
    let baseData = chatData;

    // If no active conversation, create one first
    if (!targetConvId || !baseData.conversations[targetConvId]) {
      const newConv = createNewConversation('Study Assistant');
      targetConvId = newConv.id;
      baseData = {
        ...baseData,
        conversations: { ...baseData.conversations, [newConv.id]: newConv },
        messages: { ...baseData.messages, [newConv.id]: [] },
        activeConversationId: newConv.id,
      };
    }

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}-user`,
      conversationId: targetConvId,
      sender: 'user',
      content: userText,
      timestamp: new Date().toISOString(),
    };

    const dataWithUserMsg = appendChatMessage(baseData, userMessage);
    setChatData(dataWithUserMsg);
    setIsThinking(true);
    soundEffects.playClick();

    try {
      const reply = await intelligentCoachService.respondToUser(userText, context);

      const assistantMessage: ChatMessage = {
        id: `msg-${Date.now()}-assistant`,
        conversationId: targetConvId,
        sender: 'assistant',
        content: reply.content,
        timestamp: new Date().toISOString(),
        suggestedActions: reply.suggestedActions,
      };

      const updated = persistChatReply(ownerKey, request.signal, assistantMessage);
      if (updated) {
        setChatData(updated);
        soundEffects.playSuccess();
      }
    } catch (err) {
      console.error('[RecallQuest] Coach response failed:', err);
    } finally {
      if (pending.current === request && !request.signal.aborted) {
        pending.current = null;
        setIsThinking(false);
      }
    }
  };

  // Action suggestions handler (deep-links into app)
  const handleActionClick = (action: ChatActionSuggestion) => {
    soundEffects.playClick();

    switch (action.actionType) {
      case 'start_srs_review':
        onStartSrsReview();
        setIsOpen(false);
        break;

      case 'navigate_tab':
        if (action.targetId) {
          onNavigateTab(action.targetId as NavTabId);
          setIsOpen(false);
        }
        break;

      case 'view_exam':
        if (action.targetId) {
          if (onSelectExam) onSelectExam(action.targetId);
          onNavigateTab('exams');
          setIsOpen(false);
        }
        break;

      case 'quick_prompt':
        if (action.targetId) {
          handleSendMessage(action.targetId);
        }
        break;

      default:
        break;
    }
  };

  const totalDue = srsSummary.dueTodayCount + srsSummary.overdueCount;

  return (
    <>
      <ChatFloatingTrigger
        isOpen={isOpen}
        onToggle={() => {
          if (isOpen) {
            soundEffects.playClick();
            setIsOpen(false);
          } else {
            handleOpenDrawer();
          }
        }}
        dueCardsCount={totalDue}
      />

      <ChatDrawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        conversations={conversationList}
        activeConversation={activeConversation}
        messages={currentMessages}
        isThinking={isThinking}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        onSendMessage={handleSendMessage}
        onActionClick={handleActionClick}
        streakDays={context.streakDays}
      />
    </>
  );
}
