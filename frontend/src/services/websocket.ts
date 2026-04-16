type MessageHandler = (data: unknown) => void;

class WebSocketService {
  private ws: WebSocket | null = null;
  private listeners: Map<string, Set<MessageHandler>> = new Map();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private url: string;

  constructor() {
    this.url = import.meta.env.VITE_WS_URL || 'ws://localhost:8000';
    console.error(`[WebSocket] Initialized with URL: ${this.url}`);
  }

  connect(): void {
    console.error(`[WebSocket] connect() called, current state: ${this.ws?.readyState}`);
    if (this.ws?.readyState === WebSocket.OPEN) {
      console.error('[WebSocket] Already connected, skipping');
      return;
    }

    const wsUrl = `${this.url}/api/chat`;
    console.error(`[WebSocket] Connecting to: ${wsUrl}`);
    
    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('[WebSocket] 已连接');
        this.notifyListeners('connect', {});
      };

      this.ws.onclose = (event) => {
        console.log(`[WebSocket] 已断开, code: ${event.code}, reason: ${event.reason}`);
        this.notifyListeners('disconnect', {});
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('[WebSocket] 错误:', error);
        this.notifyListeners('error', { message: '连接错误' });
      };

      this.ws.onmessage = (event) => {
        console.log('[WebSocket] 收到消息:', event.data.substring(0, 100));
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data);
        } catch (e) {
          console.error('[WebSocket] 解析消息失败:', e);
        }
      };
    } catch (error) {
      console.error('[WebSocket] 创建失败:', error);
      this.scheduleReconnect();
    }
  }

  private handleMessage(data: { type: string; content?: string; entity?: unknown }): void {
    const { type, content, entity } = data;
    
    switch (type) {
      case 'text':
        this.notifyListeners('stream_chunk', content);
        break;
      case 'done':
        this.notifyListeners('stream_end', {});
        break;
      case 'error':
        this.notifyListeners('error', { message: content });
        break;
      case 'context_update':
        this.notifyListeners('context_update', { content, entity });
        break;
      default:
        this.notifyListeners('message', data);
    }
  }

  private notifyListeners(event: string, data: unknown): void {
    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.forEach((handler) => handler(data));
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, 3000);
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  on(event: string, callback: MessageHandler): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  send(type: string, data: Record<string, unknown> = {}): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...data }));
    } else {
      console.warn('WebSocket 未连接，无法发送消息');
    }
  }

  sendMessage(content: string): void {
    this.send('message', { content });
  }

  setEntity(entityId: string): void {
    console.log(`[WebSocket] setEntity called: ${entityId}, connected: ${this.isConnected()}`);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.send('set_entity', { entity_id: entityId });
    } else {
      console.warn('[WebSocket] 未连接，尝试连接后发送 set_entity');
      this.connect();
      setTimeout(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.send('set_entity', { entity_id: entityId });
        } else {
          console.error('[WebSocket] 连接失败，无法发送 set_entity');
        }
      }, 1000);
    }
  }

  clearHistory(): void {
    this.send('clear');
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

export const wsService = new WebSocketService();
