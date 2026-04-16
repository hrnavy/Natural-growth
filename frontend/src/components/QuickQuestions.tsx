import React, { useMemo } from 'react';
import { Space, Tag, Typography } from 'antd';
import { QuestionCircleOutlined, ThunderboltOutlined, HistoryOutlined, BulbOutlined } from '@ant-design/icons';

const { Text } = Typography;

interface QuickQuestion {
  key: string;
  label: string;
  icon: React.ReactNode;
  description: string;
}

const DEFAULT_QUESTIONS: QuickQuestion[] = [
  {
    key: 'relation',
    label: '关系如何？',
    icon: <ThunderboltOutlined />,
    description: '查询实体间的关系状态',
  },
  {
    key: 'news',
    label: '最新新闻',
    icon: <BulbOutlined />,
    description: '获取相关最新新闻',
  },
  {
    key: 'evolution',
    label: '关系演变',
    icon: <HistoryOutlined />,
    description: '查看关系历史变化',
  },
  {
    key: 'factors',
    label: '影响因素',
    icon: <QuestionCircleOutlined />,
    description: '分析影响关系的关键因素',
  },
];

interface QuickQuestionsProps {
  onSelect: (question: string) => void;
  disabled?: boolean;
  questions?: QuickQuestion[];
  title?: string;
}

export function QuickQuestions({
  onSelect,
  disabled = false,
  questions = DEFAULT_QUESTIONS,
  title = '快捷问题',
}: QuickQuestionsProps) {
  const tagStyle = useMemo<React.CSSProperties>(() => ({
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    padding: '6px 12px',
    borderRadius: 16,
    fontSize: 13,
    transition: 'all 0.2s ease',
    border: '1px solid #d9d9d9',
    background: '#fff',
  }), [disabled]);

  const handleClick = (question: QuickQuestion) => {
    if (!disabled) {
      onSelect(question.label);
    }
  };

  return (
    <div style={{ padding: '12px 16px' }}>
      <Text type="secondary" style={{ fontSize: 12, marginBottom: 8, display: 'block' }}>
        {title}
      </Text>
      <Space size={[8, 8]} wrap>
        {questions.map((question) => (
          <Tag
            key={question.key}
            style={tagStyle}
            onClick={() => handleClick(question)}
            onMouseEnter={(e) => {
              if (!disabled) {
                e.currentTarget.style.borderColor = '#1890ff';
                e.currentTarget.style.color = '#1890ff';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#d9d9d9';
              e.currentTarget.style.color = 'rgba(0, 0, 0, 0.88)';
            }}
          >
            {question.icon}
            <span style={{ marginLeft: 4 }}>{question.label}</span>
          </Tag>
        ))}
      </Space>
    </div>
  );
}

export default QuickQuestions;
