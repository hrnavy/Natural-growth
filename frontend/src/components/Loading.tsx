import { Spin, Typography, Space } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import type { CSSProperties } from 'react';

const { Text } = Typography;

interface LoadingProps {
  tip?: string;
  size?: 'small' | 'default' | 'large';
  fullscreen?: boolean;
  style?: CSSProperties;
}

export function Loading({ 
  tip = '加载中...', 
  size = 'default',
  fullscreen = false,
  style,
}: LoadingProps) {
  const containerStyle: CSSProperties = fullscreen
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        background: 'rgba(255, 255, 255, 0.8)',
        zIndex: 1000,
        ...style,
      }
    : {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '40px 0',
        ...style,
      };

  return (
    <div style={containerStyle}>
      <Space direction="vertical" align="center">
        <Spin 
          indicator={<LoadingOutlined style={{ fontSize: size === 'large' ? 48 : size === 'small' ? 20 : 32 }} spin />} 
          size={size}
        />
        <Text type="secondary">{tip}</Text>
      </Space>
    </div>
  );
}

interface LoadingOverlayProps {
  visible: boolean;
  tip?: string;
}

export function LoadingOverlay({ visible, tip = '加载中...' }: LoadingOverlayProps) {
  if (!visible) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        background: 'rgba(255, 255, 255, 0.7)',
        zIndex: 10,
      }}
    >
      <Spin tip={tip} size="large" />
    </div>
  );
}

interface SkeletonGraphProps {
  height?: number | string;
}

export function SkeletonGraph({ height = 400 }: SkeletonGraphProps) {
  return (
    <div
      style={{
        height,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        background: '#fafafa',
        borderRadius: 8,
      }}
    >
      <Loading tip="正在加载图谱数据..." />
    </div>
  );
}

interface LoadingDotsProps {
  text?: string;
}

export function LoadingDots({ text }: LoadingDotsProps) {
  return (
    <Space>
      <Spin indicator={<LoadingOutlined spin />} size="small" />
      {text && <Text type="secondary">{text}</Text>}
    </Space>
  );
}
