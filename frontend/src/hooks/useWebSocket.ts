import { useEffect, useRef, useCallback, useState } from 'react';
import { wsService } from '../services/websocket';

export function useWebSocket(event: string, callback: (data: unknown) => void): void {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    wsService.connect();
    const unsubscribe = wsService.on(event, (data) => {
      callbackRef.current(data);
    });

    return () => {
      unsubscribe();
    };
  }, [event]);
}

export function useWebSocketSend(): (type: string, data: Record<string, unknown>) => void {
  return useCallback((type: string, data: Record<string, unknown> = {}) => {
    wsService.send(type, data);
  }, []);
}

export function useWebSocketConnection(): boolean {
  const [isConnected, setIsConnected] = useState(wsService.isConnected());
  
  useEffect(() => {
    wsService.connect();
    
    const unsubConnect = wsService.on('connect', () => setIsConnected(true));
    const unsubDisconnect = wsService.on('disconnect', () => setIsConnected(false));

    return () => {
      unsubConnect();
      unsubDisconnect();
    };
  }, []);

  return isConnected;
}

export interface UseChatWebSocketOptions {
  onMessage?: (data: unknown) => void;
  onStreamChunk?: (chunk: string) => void;
  onStreamEnd?: () => void;
  onError?: (error: string) => void;
}

export function useChatWebSocket(options: UseChatWebSocketOptions = {}) {
  const [isConnected, setIsConnected] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    console.error('[useChatWebSocket] useEffect called, calling wsService.connect()');
    wsService.connect();

    const unsubConnect = wsService.on('connect', () => {
      console.error('[useChatWebSocket] Connected');
      setIsConnected(true);
    });

    const unsubDisconnect = wsService.on('disconnect', () => {
      console.error('[useChatWebSocket] Disconnected');
      setIsConnected(false);
      setIsStreaming(false);
    });

    const unsubMessage = wsService.on('message', (data: unknown) => {
      optionsRef.current.onMessage?.(data);
    });

    const unsubStream = wsService.on('stream_chunk', (data: unknown) => {
      setIsStreaming(true);
      const chunk = typeof data === 'string' ? data : String(data);
      optionsRef.current.onStreamChunk?.(chunk);
    });

    const unsubStreamEnd = wsService.on('stream_end', () => {
      setIsStreaming(false);
      optionsRef.current.onStreamEnd?.();
    });

    const unsubError = wsService.on('error', (data: unknown) => {
      setIsStreaming(false);
      const errorMsg = typeof data === 'string' ? data : (data as { message?: string })?.message || '未知错误';
      optionsRef.current.onError?.(errorMsg);
    });

    return () => {
      unsubConnect();
      unsubDisconnect();
      unsubMessage();
      unsubStream();
      unsubStreamEnd();
      unsubError();
    };
  }, []);

  const sendMessage = useCallback((content: string) => {
    if (!wsService.isConnected()) {
      console.warn('WebSocket未连接，无法发送消息');
      return false;
    }
    setIsStreaming(true);
    wsService.sendMessage(content);
    return true;
  }, []);

  const setEntity = useCallback((entityId: string) => {
    wsService.setEntity(entityId);
  }, []);

  const clearHistory = useCallback(() => {
    wsService.clearHistory();
  }, []);

  return {
    isConnected,
    isStreaming,
    sendMessage,
    setEntity,
    clearHistory,
  };
}
