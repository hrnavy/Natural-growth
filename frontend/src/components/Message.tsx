import { useMemo } from 'react';
import { Typography, Avatar, Space } from 'antd';
import { UserOutlined, RobotOutlined, WarningOutlined } from '@ant-design/icons';
import type { Message } from '../types';

const { Paragraph, Text } = Typography;

interface MessageItemProps {
  message: Message;
  isStreaming?: boolean;
}

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return '刚刚';
  if (diffMins < 60) return `${diffMins}分钟前`;
  if (diffHours < 24) return `${diffHours}小时前`;
  if (diffDays < 7) return `${diffDays}天前`;
  
  return date.toLocaleDateString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderMarkdownContent(content: string): React.ReactNode {
  const lines = content.split('\n');
  
  return lines.map((line, index) => {
    if (line.startsWith('### ')) {
      return <h4 key={index} style={{ margin: '12px 0 8px', fontWeight: 600 }}>{line.slice(4)}</h4>;
    }
    if (line.startsWith('## ')) {
      return <h3 key={index} style={{ margin: '16px 0 10px', fontWeight: 600 }}>{line.slice(3)}</h3>;
    }
    if (line.startsWith('# ')) {
      return <h2 key={index} style={{ margin: '16px 0 12px', fontWeight: 600 }}>{line.slice(2)}</h2>;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      return <li key={index} style={{ marginLeft: 16 }}>{renderInlineMarkdown(line.slice(2))}</li>;
    }
    if (line.startsWith('```')) {
      return null;
    }
    if (line.trim() === '') {
      return <br key={index} />;
    }
    
    return <div key={index}>{renderInlineMarkdown(line)}</div>;
  });
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;

  const patterns = [
    { regex: /\*\*(.+?)\*\*/g, render: (_match: string, content: string) => <strong key={key++}>{content}</strong> },
    { regex: /\*(.+?)\*/g, render: (_match: string, content: string) => <em key={key++}>{content}</em> },
    { regex: /`(.+?)`/g, render: (_match: string, content: string) => (
      <code key={key++} style={{ 
        background: '#f5f5f5', 
        padding: '2px 6px', 
        borderRadius: 4,
        fontSize: '0.9em',
      }}>{content}</code>
    )},
  ];

  while (remaining.length > 0) {
    let earliestMatch: { index: number; pattern: typeof patterns[0]; match: RegExpExecArray } | null = null;

    for (const pattern of patterns) {
      pattern.regex.lastIndex = 0;
      const match = pattern.regex.exec(remaining);
      if (match && (earliestMatch === null || match.index < earliestMatch.index)) {
        earliestMatch = { index: match.index, pattern, match };
      }
    }

    if (earliestMatch) {
      if (earliestMatch.index > 0) {
        parts.push(remaining.slice(0, earliestMatch.index));
      }
      const matchContent = earliestMatch.match[1];
      parts.push(earliestMatch.pattern.render(earliestMatch.match[0], matchContent));
      remaining = remaining.slice(earliestMatch.index + earliestMatch.match[0].length);
    } else {
      parts.push(remaining);
      break;
    }
  }

  return parts.length > 0 ? parts : text;
}

export function MessageItem({ message, isStreaming }: MessageItemProps) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';
  const isAssistant = message.role === 'assistant';

  const containerStyle = useMemo<React.CSSProperties>(() => ({
    display: 'flex',
    justifyContent: isUser ? 'flex-end' : 'flex-start',
    marginBottom: 16,
    padding: '0 16px',
  }), [isUser]);

  const messageBoxStyle = useMemo<React.CSSProperties>(() => ({
    maxWidth: '80%',
    padding: '12px 16px',
    borderRadius: 12,
    backgroundColor: isUser ? '#1890ff' : isSystem ? '#fff2f0' : '#f5f5f5',
    color: isUser ? '#fff' : 'rgba(0, 0, 0, 0.88)',
    position: 'relative',
  }), [isUser, isSystem]);

  const avatar = useMemo(() => {
    if (isUser) {
      return <Avatar icon={<UserOutlined />} style={{ backgroundColor: '#1890ff' }} />;
    }
    if (isSystem) {
      return <Avatar icon={<WarningOutlined />} style={{ backgroundColor: '#ff4d4f' }} />;
    }
    return <Avatar icon={<RobotOutlined />} style={{ backgroundColor: '#87d068' }} />;
  }, [isUser, isSystem]);

  return (
    <div style={containerStyle}>
      <Space align="start" direction="horizontal" style={{ flexDirection: isUser ? 'row-reverse' : 'row' }}>
        {avatar}
        <div style={messageBoxStyle}>
          {!isUser && (
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              {isAssistant ? 'AI 助手' : '系统'}
            </Text>
          )}
          <div style={{ lineHeight: 1.6 }}>
            {isUser ? (
              <Paragraph style={{ margin: 0, color: 'inherit', whiteSpace: 'pre-wrap' }}>
                {message.content}
              </Paragraph>
            ) : (
              renderMarkdownContent(message.content)
            )}
            {isStreaming && (
              <span className="typing-cursor" style={{
                display: 'inline-block',
                width: 8,
                height: 16,
                backgroundColor: '#1890ff',
                marginLeft: 2,
                animation: 'blink 1s infinite',
              }} />
            )}
          </div>
          <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 8 }}>
            {formatTimestamp(message.timestamp)}
          </Text>
        </div>
      </Space>
    </div>
  );
}

export default MessageItem;
