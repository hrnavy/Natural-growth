import { ConfigProvider, Layout, Typography, theme, Drawer, Button, Tooltip, Space } from 'antd';
import { MenuOutlined, MessageOutlined } from '@ant-design/icons';
import { GraphView, SearchBar, ChatPanel, ExplorationPath, Loading, ErrorBoundary } from './components';
import { useGraphStore, useUIStore, useChatStore } from './stores';
import { useGraphQuery } from './hooks';
import { useEffect, useCallback, useMemo } from 'react';
import { apiService } from './services/api';
import { wsService } from './services/websocket';
import type { Entity, Message } from './types';

const { Header, Content, Sider } = Layout;
const { Title, Text } = Typography;

const MOBILE_BREAKPOINT = 768;

function AppContent() {
  const { 
    graphData, 
    explorationPath, 
    setSelectedEntity, 
    pushToPath,
    setLoading,
    setError,
  } = useGraphStore();
  
  const { 
    isMobile, 
    setIsMobile, 
    sidebarCollapsed, 
    setSidebarCollapsed,
    toggleSidebar,
  } = useUIStore();
  
  const { addMessage } = useChatStore();
  
  const { queryNaturalLanguage, queryGraph, isLoading, error } = useGraphQuery();

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (mobile && !sidebarCollapsed) {
        setSidebarCollapsed(true);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [setIsMobile, sidebarCollapsed, setSidebarCollapsed]);

  useEffect(() => {
    const initApp = async () => {
      console.log('[App] initApp called');
      try {
        console.log('[App] calling checkHealth...');
        const healthCheck = await apiService.checkHealth();
        console.log('[App] checkHealth result:', healthCheck);
        if (healthCheck.success) {
          addWelcomeMessage();
        }
      } catch (error) {
        console.warn('Backend not available, running in demo mode', error);
        addWelcomeMessage();
      }
    };

    initApp();
  }, []);

  const addWelcomeMessage = useCallback(() => {
    const welcomeMessage: Message = {
      id: `welcome-${Date.now()}`,
      role: 'assistant',
      content: '你好！我是关系图谱助手。你可以通过搜索框查找实体，或者在图谱中点击节点来探索关系网络。有什么我可以帮助你的吗？',
      timestamp: new Date().toISOString(),
    };
    addMessage(welcomeMessage);
  }, [addMessage]);

  const handleEntitySelect = useCallback(async (entity: Entity) => {
    setLoading(true);
    setError(null);
    console.error(`[handleEntitySelect] Called with entity: ${entity.id} - ${entity.name}`);
    
    try {
      console.error(`[handleEntitySelect] Calling apiService.exploreEntity(${entity.id})`);
      const response = await apiService.exploreEntity(
        entity.id,
        explorationPath.length > 0 ? explorationPath[explorationPath.length - 1].id : undefined
      );
      console.error(`[handleEntitySelect] API response:`, response);
      
      if (response.success && response.data) {
        console.error(`[handleEntitySelect] Response success, pushing to path`);
        pushToPath(response.data.entity);
        
        console.error(`[handleEntitySelect] Calling wsService.setEntity(${entity.id})`);
        wsService.setEntity(entity.id);
        
        const contextMessage: Message = {
          id: `context-${Date.now()}`,
          role: 'assistant',
          content: `正在探索「${entity.name}」的关系网络。${response.data.suggestions.length > 0 ? '你可以问我：' + response.data.suggestions.slice(0, 2).join('、') : ''}`,
          timestamp: new Date().toISOString(),
        };
        addMessage(contextMessage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载实体失败');
    } finally {
      setLoading(false);
    }
  }, [explorationPath, pushToPath, addMessage, setLoading, setError]);

  const handleSearch = useCallback(async (query: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiService.searchEntities(query);
      if (response.success && response.data && response.data.length > 0) {
        const entity = response.data[0];
        await handleEntitySelect(entity);
      } else {
        await queryNaturalLanguage(query);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '搜索失败');
    } finally {
      setLoading(false);
    }
  }, [handleEntitySelect, queryNaturalLanguage, setLoading, setError]);

  const handleNodeClick = useCallback((_nodeId: string, entity: Entity) => {
    setSelectedEntity(entity);
    handleEntitySelect(entity);
  }, [setSelectedEntity, handleEntitySelect]);

  const handlePathEntitySelect = useCallback((entity: Entity) => {
    queryGraph(entity.id);
  }, [queryGraph]);

  const handleClearPath = useCallback(() => {
    queryGraph();
  }, [queryGraph]);

  const currentEntityName = useMemo(() => {
    if (explorationPath.length > 0) {
      return explorationPath[explorationPath.length - 1].name;
    }
    return '关系图谱';
  }, [explorationPath]);

  const graphContainer = useMemo(() => (
    <div style={{ 
      background: '#fff', 
      borderRadius: 8,
      height: '100%',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {isLoading && <Loading tip="加载图谱数据..." />}
      <GraphView 
        data={graphData}
        onNodeClick={handleNodeClick}
        height="100%"
        loading={isLoading}
      />
    </div>
  ), [graphData, handleNodeClick, isLoading]);

  const chatContainer = useMemo(() => (
    <ChatPanel
      title="智能对话"
      placeholder="输入您的问题..."
      showQuickQuestions={true}
      height="100%"
    />
  ), []);

  if (isMobile) {
    return (
      <Layout style={{ minHeight: '100vh' }}>
        <Header style={{ 
          display: 'flex', 
          alignItems: 'center', 
          background: '#fff',
          borderBottom: '1px solid #f0f0f0',
          padding: '0 12px',
          height: 56,
        }}>
          <Button 
            type="text" 
            icon={<MenuOutlined />} 
            onClick={toggleSidebar}
            style={{ marginRight: 8 }}
          />
          <Title level={5} style={{ margin: 0, flex: 1, fontSize: 16 }}>
            {currentEntityName}
          </Title>
        </Header>
        
        <ExplorationPath 
          onEntitySelect={handlePathEntitySelect}
          onClear={handleClearPath}
        />
        
        <Content style={{ 
          padding: 12, 
          background: '#f5f5f5',
          flex: 1,
        }}>
          <div style={{ 
            background: '#fff', 
            padding: 12, 
            borderRadius: 8,
            marginBottom: 12,
          }}>
            <SearchBar 
              onSearch={handleSearch}
              onEntitySelect={handleEntitySelect}
              placeholder="搜索实体..."
              loading={isLoading}
              error={error}
            />
          </div>
          
          <div style={{ 
            height: 'calc(100% - 100px)',
            minHeight: 300,
          }}>
            {graphContainer}
          </div>
        </Content>

        <Drawer
          title={
            <Space>
              <MessageOutlined />
              <span>智能对话</span>
            </Space>
          }
          placement="right"
          onClose={() => setSidebarCollapsed(true)}
          open={!sidebarCollapsed}
          width="85%"
          styles={{
            body: { padding: 0, display: 'flex', flexDirection: 'column' },
          }}
        >
          {chatContainer}
        </Drawer>

        <div
          style={{
            position: 'fixed',
            right: 16,
            bottom: 16,
            zIndex: 100,
          }}
        >
          <Tooltip title="打开对话" placement="left">
            <Button
              type="primary"
              shape="circle"
              size="large"
              icon={<MessageOutlined />}
              onClick={toggleSidebar}
            />
          </Tooltip>
        </div>
      </Layout>
    );
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ 
        display: 'flex', 
        alignItems: 'center', 
        background: '#fff',
        borderBottom: '1px solid #f0f0f0',
        padding: '0 24px',
        height: 64,
      }}>
        <Title level={4} style={{ margin: 0, marginRight: 24, whiteSpace: 'nowrap' }}>
          关系图谱 Agent
        </Title>
        <div style={{ flex: 1, maxWidth: 600 }}>
          <SearchBar 
            onSearch={handleSearch}
            onEntitySelect={handleEntitySelect}
            placeholder="输入实体名称或自然语言查询..."
            loading={isLoading}
            error={error}
          />
        </div>
        <div style={{ marginLeft: 16, display: 'flex', alignItems: 'center' }}>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {explorationPath.length > 0 && `探索深度: ${explorationPath.length}`}
          </Text>
        </div>
      </Header>
      
      <ExplorationPath 
        onEntitySelect={handlePathEntitySelect}
        onClear={handleClearPath}
      />
      
      <Layout>
        <Content style={{ 
          padding: 16, 
          background: '#f5f5f5',
          flex: '0 0 70%',
          maxWidth: '70%',
        }}>
          <div style={{ 
            height: 'calc(100vh - 140px)',
            position: 'relative',
          }}>
            {graphContainer}
          </div>
        </Content>
        
        <Sider 
          width="30%"
          style={{ 
            background: '#fff', 
            borderLeft: '1px solid #f0f0f0',
            minWidth: 320,
            maxWidth: 500,
          }}
        >
          <div style={{ 
            height: 'calc(100vh - 104px)',
            display: 'flex',
            flexDirection: 'column',
          }}>
            {chatContainer}
          </div>
        </Sider>
      </Layout>
    </Layout>
  );
}

function App() {
  return (
    <ConfigProvider
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: '#1890ff',
          borderRadius: 6,
        },
      }}
    >
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
    </ConfigProvider>
  );
}

export default App;
