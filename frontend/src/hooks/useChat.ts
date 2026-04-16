import { useState, useCallback, useEffect, useRef } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Message } from '../types';

const STORAGE_KEY = 'chat-history';

interface ChatState {
  messages: Message[];
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => string;
  updateMessage: (id: string, content: string) => void;
  clearMessages: () => void;
  getMessages: () => Message[];
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      messages: [],

      addMessage: (message) => {
        const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const newMessage: Message = {
          ...message,
          id,
          timestamp: new Date().toISOString(),
        };
        set((state) => ({
          messages: [...state.messages, newMessage],
        }));
        return id;
      },

      updateMessage: (id, content) => {
        set((state) => ({
          messages: state.messages.map((msg) =>
            msg.id === id ? { ...msg, content } : msg
          ),
        }));
      },

      clearMessages: () => {
        set({ messages: [] });
      },

      getMessages: () => get().messages,
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({ messages: state.messages }),
    }
  )
);

export interface UseChatOptions {
  maxMessages?: number;
  onMessageSent?: (message: Message) => void;
  onMessageReceived?: (message: Message) => void;
}

export function useChat(options: UseChatOptions = {}) {
  const { maxMessages = 100, onMessageSent, onMessageReceived } = options;
  const messages = useChatStore((state) => state.messages);
  const addMessage = useChatStore((state) => state.addMessage);
  const updateMessage = useChatStore((state) => state.updateMessage);
  const clearMessages = useChatStore((state) => state.clearMessages);
  
  const [isTyping, setIsTyping] = useState(false);
  const streamingContentRef = useRef<string>('');
  const streamingIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (messages.length > maxMessages) {
      const excessCount = messages.length - maxMessages;
      useChatStore.setState((state) => ({
        messages: state.messages.slice(excessCount),
      }));
    }
  }, [messages.length, maxMessages]);

  const sendUserMessage = useCallback((content: string, metadata?: Record<string, unknown>) => {
    if (!content.trim()) return null;

    const messageId = addMessage({
      role: 'user',
      content: content.trim(),
      metadata,
    });

    const newMessage = messages.find((m) => m.id === messageId);
    if (newMessage) {
      onMessageSent?.(newMessage);
    }

    return messageId;
  }, [addMessage, messages, onMessageSent]);

  const startStreamingMessage = useCallback(() => {
    setIsTyping(true);
    streamingContentRef.current = '';
    
    const messageId = addMessage({
      role: 'assistant',
      content: '',
    });
    
    streamingIdRef.current = messageId;
    return messageId;
  }, [addMessage]);

  const appendStreamContent = useCallback((chunk: string) => {
    if (!streamingIdRef.current) return;

    streamingContentRef.current += chunk;
    updateMessage(streamingIdRef.current, streamingContentRef.current);
  }, [updateMessage]);

  const endStreamingMessage = useCallback(() => {
    setIsTyping(false);
    
    if (streamingIdRef.current) {
      const message = messages.find((m) => m.id === streamingIdRef.current);
      if (message) {
        onMessageReceived?.(message);
      }
    }
    
    streamingIdRef.current = null;
    streamingContentRef.current = '';
  }, [messages, onMessageReceived]);

  const addAssistantMessage = useCallback((content: string, metadata?: Record<string, unknown>) => {
    const messageId = addMessage({
      role: 'assistant',
      content,
      metadata,
    });

    const newMessage = messages.find((m) => m.id === messageId);
    if (newMessage) {
      onMessageReceived?.(newMessage);
    }

    return messageId;
  }, [addMessage, messages, onMessageReceived]);

  const addErrorMessage = useCallback((error: string) => {
    return addMessage({
      role: 'system',
      content: `错误: ${error}`,
    });
  }, [addMessage]);

  return {
    messages,
    isTyping,
    sendUserMessage,
    addAssistantMessage,
    addErrorMessage,
    startStreamingMessage,
    appendStreamContent,
    endStreamingMessage,
    clearMessages,
  };
}
