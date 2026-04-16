import { useRef, useEffect, useCallback, useMemo } from 'react';
import { Card, Empty, Typography, Badge, Button, Tooltip, Space } from 'antd';
import { MessageOutlined, WifiOutlined, DisconnectOutlined, DeleteOutlined } from '@ant-design/icons';
import { MessageItem } from './Message';
import { ChatInput } from './ChatInput';
import { QuickQuestions } from './QuickQuestions';
import { TypingIndicator } from './StreamingMessage';
import { useChat } from '../hooks/useChat';
import { useChatWebSocket } from '../hooks/useWebSocket';
import type { Message } from '../types';

const { Title, Text } = Typography;

interface ChatPanelProps {
  title?: string;
  placeholder?: string;
  showQuickQuestions?: boolean;
  onMessageSent?: (message: Message) => void;
  onMessageReceived?: (message: Message) => void;
  height?: string | number;
}

export function ChatPanel({
  title = '智能对话',
  placeholder = '输入您的问题...',
  showQuickQuestions = true,
  onMessageSent,
  onMessageReceived,
  height = '100%',
}: ChatPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  
  const {
    messages,
    isTyping,
    sendUserMessage,
    startStreamingMessage,
    appendStreamContent,
    endStreamingMessage,
    addErrorMessage,
    clearMessages,
  } = useChat({
    maxMessages: 100,
    onMessageSent,
    onMessageReceived,
  });

  const { isConnected, isStreaming, sendMessage } = useChatWebSocket({
    onStreamChunk: (chunk) => {
      appendStreamContent(chunk);
    },
    onStreamEnd: () => {
      endStreamingMessage();
    },
    onError: (error) => {
      addErrorMessage(error);
      endStreamingMessage();
    },
  });

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSend = useCallback((content: string) => {
    const messageId = sendUserMessage(content);
    if (messageId) {
      startStreamingMessage();
      const sent = sendMessage(content);
      if (!sent) {
        addErrorMessage('无法连接到服务器，请检查网络连接');
        endStreamingMessage();
      }
    }
  }, [sendUserMessage, startStreamingMessage, sendMessage, addErrorMessage, endStreamingMessage]);

  const handleQuickQuestionSelect = useCallback((question: string) => {
    handleSend(question);
  }, [handleSend]);

  const handleClear = useCallback(() => {
    clearMessages();
  }, [clearMessages]);

  const isEmpty = messages.length === 0;
  const inputDisabled = isStreaming || !isConnected;

  const connectionStatus = useMemo(() => {
    if (isConnected) {
      return (
        <Badge status="success" text={
          <Text type="success" style={{ fontSize: 12 }}>
            <WifiOutlined /> 已连接
          </Text>
        } />
      );
    }
    return (
      <Badge status="error" text={
        <Text type="danger" style={{ fontSize: 12 }}>
          <DisconnectOutlined /> 未连接
        </Text>
      } />
    );
  }, [isConnected]);

  const containerStyle = useMemo<React.CSSProperties>(() => ({
    display: 'flex',
    flexDirection: 'column',
    height,
    backgroundColor: '#fafafa',
  }), [height]);

  const headerStyle = useMemo<React.CSSProperties>(() => ({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    borderBottom: '1px solid #f0f0f0',
    backgroundColor: '#fff',
  }), []);

  const messagesStyle = useMemo<React.CSSProperties>(() => ({
    flex: 1,
    overflowY: 'auto',
    padding: '16px 0',
  }), []);

  const emptyStyle = useMemo<React.CSSProperties>(() => ({
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100%',
  }), []);

  return (
    <Card 
      style={containerStyle}
      styles={{ body: { display: 'flex', flexDirection: 'column', flex: 1, padding: 0 } }}
    >
      <div style={headerStyle}>
        <Space>
          <MessageOutlined style={{ fontSize: 18, color: '#1890ff' }} />
          <Title level={5} style={{ margin: 0 }}>{title}</Title>
        </Space>
        <Space>
          {connectionStatus}
          {!isEmpty && (
            <Tooltip title="清空对话">
              <Button 
                type="text" 
                icon={<DeleteOutlined />} 
                size="small"
                onClick={handleClear}
              />
            </Tooltip>
          )}
        </Space>
      </div>

      <div ref={messagesContainerRef} style={messagesStyle}>
        {isEmpty ? (
          <div style={emptyStyle}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <Space direction="vertical" size="small">
                  <Text type="secondary">开始对话吧</Text>
                  {showQuickQuestions && (
                    <QuickQuestions
                      onSelect={handleQuickQuestionSelect}
                      disabled={inputDisabled}
                      title="试试这些问题"
                    />
                  )}
                </Space>
              }
            />
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <MessageItem
                key={message.id}
                message={message}
                isStreaming={isStreaming && message.id === messages[messages.length - 1]?.id && message.role === 'assistant'}
              />
            ))}
            {isTyping && messages[messages.length - 1]?.role !== 'assistant' && (
              <TypingIndicator />
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {!isEmpty && showQuickQuestions && (
        <QuickQuestions
          onSelect={handleQuickQuestionSelect}
          disabled={inputDisabled}
        />
      )}

      <ChatInput
        onSend={handleSend}
        onClear={isEmpty ? undefined : handleClear}
        disabled={inputDisabled}
        placeholder={placeholder}
      />
    </Card>
  );
}

export default ChatPanel;
