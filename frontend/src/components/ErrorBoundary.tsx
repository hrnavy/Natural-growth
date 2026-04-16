import { Component } from 'react';
import { Result, Button, Typography } from 'antd';
import { BugOutlined, ReloadOutlined } from '@ant-design/icons';

const { Paragraph, Text } = Typography;

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo });
    this.props.onError?.(error, errorInfo);
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          style={{
            height: '100vh',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}
        >
          <Result
            status="error"
            icon={<BugOutlined />}
            title="页面出现错误"
            subTitle="抱歉，页面遇到了一些问题。请尝试刷新页面或联系技术支持。"
            extra={[
              <Button key="reset" onClick={this.handleReset}>
                重试
              </Button>,
              <Button key="reload" type="primary" icon={<ReloadOutlined />} onClick={this.handleReload}>
                刷新页面
              </Button>,
            ]}
          >
            {import.meta.env.DEV && this.state.error && (
              <div style={{ textAlign: 'left', maxWidth: 600, margin: '0 auto' }}>
                <Paragraph>
                  <Text strong style={{ fontSize: 16 }}>
                    错误信息:
                  </Text>
                </Paragraph>
                <Paragraph>
                  <Text type="danger">{this.state.error.toString()}</Text>
                </Paragraph>
                {this.state.errorInfo && (
                  <>
                    <Paragraph>
                      <Text strong style={{ fontSize: 16 }}>
                        组件堆栈:
                      </Text>
                    </Paragraph>
                    <Paragraph>
                      <pre
                        style={{
                          fontSize: 12,
                          overflow: 'auto',
                          maxHeight: 200,
                          background: '#f5f5f5',
                          padding: 12,
                          borderRadius: 4,
                        }}
                      >
                        {this.state.errorInfo.componentStack}
                      </pre>
                    </Paragraph>
                  </>
                )}
              </div>
            )}
          </Result>
        </div>
      );
    }

    return this.props.children;
  }
}

interface ErrorMessageProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  showRetry?: boolean;
}

export function ErrorMessage({
  title = '发生错误',
  message,
  onRetry,
  onDismiss,
  showRetry = true,
}: ErrorMessageProps) {
  return (
    <Result
      status="error"
      title={title}
      subTitle={message}
      extra={[
        showRetry && onRetry && (
          <Button key="retry" type="primary" onClick={onRetry}>
            重试
          </Button>
        ),
        onDismiss && (
          <Button key="dismiss" onClick={onDismiss}>
            关闭
          </Button>
        ),
      ].filter(Boolean)}
    />
  );
}

interface NetworkErrorProps {
  onRetry?: () => void;
}

export function NetworkError({ onRetry }: NetworkErrorProps) {
  return (
    <Result
      status="500"
      title="网络连接失败"
      subTitle="无法连接到服务器，请检查您的网络连接后重试。"
      extra={
        onRetry && (
          <Button type="primary" onClick={onRetry}>
            重新连接
          </Button>
        )
      }
    />
  );
}

interface NotFoundErrorProps {
  entityName?: string;
  onBack?: () => void;
}

export function NotFoundError({ entityName, onBack }: NotFoundErrorProps) {
  return (
    <Result
      status="404"
      title="未找到内容"
      subTitle={entityName ? `未找到 "${entityName}" 相关的信息` : '请求的内容不存在'}
      extra={
        onBack && (
          <Button type="primary" onClick={onBack}>
            返回
          </Button>
        )
      }
    />
  );
}
