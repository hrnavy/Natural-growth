import { useState, useRef, useCallback, useEffect } from 'react';
import { Input, Button, Space, Tooltip } from 'antd';
import type { TextAreaRef } from 'antd/es/input/TextArea';
import { SendOutlined, ClearOutlined } from '@ant-design/icons';

const { TextArea } = Input;

interface ChatInputProps {
  onSend: (message: string) => void;
  onClear?: () => void;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export function ChatInput({
  onSend,
  onClear,
  disabled = false,
  placeholder = '输入消息...',
  maxLength = 2000,
}: ChatInputProps) {
  const [value, setValue] = useState('');
  const textAreaRef = useRef<TextAreaRef>(null);

  useEffect(() => {
    if (textAreaRef.current && !disabled) {
      textAreaRef.current.focus();
    }
  }, [disabled]);

  const handleSend = useCallback(() => {
    const trimmedValue = value.trim();
    if (trimmedValue && !disabled) {
      onSend(trimmedValue);
      setValue('');
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
  }, []);

  const handleClear = useCallback(() => {
    setValue('');
    onClear?.();
  }, [onClear]);

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div style={{ padding: '16px', background: '#fff', borderTop: '1px solid #f0f0f0' }}>
      <Space.Compact style={{ width: '100%', display: 'flex', alignItems: 'flex-end' }}>
        <TextArea
          ref={textAreaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          autoSize={{ minRows: 1, maxRows: 4 }}
          style={{ 
            flex: 1, 
            resize: 'none',
            borderRadius: '8px 0 0 8px',
          }}
          showCount
        />
        <Tooltip title={disabled ? '等待响应中...' : '发送消息 (Enter)'}>
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            disabled={!canSend}
            style={{ 
              height: 'auto',
              minHeight: 32,
              borderRadius: '0 8px 8px 0',
            }}
          >
            发送
          </Button>
        </Tooltip>
      </Space.Compact>
      <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: '#999' }}>
          按 Enter 发送，Shift + Enter 换行
        </span>
        {onClear && (
          <Tooltip title="清空对话">
            <Button
              type="text"
              size="small"
              icon={<ClearOutlined />}
              onClick={handleClear}
              style={{ color: '#999' }}
            >
              清空
            </Button>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

export default ChatInput;
