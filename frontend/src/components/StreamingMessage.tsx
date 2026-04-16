import React, { useEffect, useState, useRef, useMemo } from 'react';
import { Avatar, Typography, Space } from 'antd';
import { RobotOutlined } from '@ant-design/icons';

const { Text } = Typography;

interface StreamingMessageProps {
  content: string;
  isComplete?: boolean;
  speed?: number;
  onCharRender?: (char: string) => void;
}

export function StreamingMessage({
  content,
  isComplete = false,
  speed = 30,
  onCharRender,
}: StreamingMessageProps) {
  const [displayedContent, setDisplayedContent] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const animationRef = useRef<number | null>(null);
  const lastContentRef = useRef<string>('');

  useEffect(() => {
    if (content !== lastContentRef.current) {
      if (content.startsWith(lastContentRef.current)) {
        // 新内容追加，继续从当前位置显示
      } else {
        // 内容完全不同，重置显示
        setDisplayedContent('');
        setCurrentIndex(0);
      }
      lastContentRef.current = content;
    }
  }, [content]);

  useEffect(() => {
    if (isComplete) {
      setDisplayedContent(content);
      setCurrentIndex(content.length);
      return;
    }

    if (currentIndex < content.length) {
      animationRef.current = window.setTimeout(() => {
        const nextChar = content[currentIndex];
        setDisplayedContent((prev) => prev + nextChar);
        setCurrentIndex((prev) => prev + 1);
        onCharRender?.(nextChar);
      }, speed);

      return () => {
        if (animationRef.current) {
          clearTimeout(animationRef.current);
        }
      };
    }
  }, [content, currentIndex, isComplete, speed, onCharRender]);

  useEffect(() => {
    if (isComplete && animationRef.current) {
      clearTimeout(animationRef.current);
      setDisplayedContent(content);
    }
  }, [isComplete, content]);

  const containerStyle = useMemo<React.CSSProperties>(() => ({
    display: 'flex',
    justifyContent: 'flex-start',
    marginBottom: 16,
    padding: '0 16px',
  }), []);

  const messageBoxStyle = useMemo<React.CSSProperties>(() => ({
    maxWidth: '80%',
    padding: '12px 16px',
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    color: 'rgba(0, 0, 0, 0.88)',
    position: 'relative',
  }), []);

  return (
    <div style={containerStyle}>
      <Space align="start">
        <Avatar icon={<RobotOutlined />} style={{ backgroundColor: '#87d068' }} />
        <div style={messageBoxStyle}>
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            AI 助手
          </Text>
          <div style={{ lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
            {displayedContent}
            {!isComplete && (
              <span 
                className="typing-cursor"
                style={{
                  display: 'inline-block',
                  width: 8,
                  height: 16,
                  backgroundColor: '#1890ff',
                  marginLeft: 2,
                  animation: 'blink 1s infinite',
                  verticalAlign: 'middle',
                }}
              />
            )}
          </div>
        </div>
      </Space>
    </div>
  );
}

interface TypingIndicatorProps {
  text?: string;
}

export function TypingIndicator({ text = '正在思考' }: TypingIndicatorProps) {
  const [dots, setDots] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : prev + '.'));
    }, 500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 16, padding: '0 16px' }}>
      <Space align="start">
        <Avatar icon={<RobotOutlined />} style={{ backgroundColor: '#87d068' }} />
        <div style={{
          padding: '12px 16px',
          borderRadius: 12,
          backgroundColor: '#f5f5f5',
          color: 'rgba(0, 0, 0, 0.65)',
        }}>
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            AI 助手
          </Text>
          <span>{text}{dots}</span>
        </div>
      </Space>
    </div>
  );
}

export default StreamingMessage;
