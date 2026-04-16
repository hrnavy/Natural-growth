import { Breadcrumb, Button, Tooltip, Space, Tag } from 'antd';
import { RightOutlined, ClearOutlined, HomeOutlined } from '@ant-design/icons';
import { useMemo } from 'react';
import type { Entity } from '../types';
import { useGraphStore } from '../stores';

interface ExplorationPathProps {
  onEntitySelect?: (entity: Entity, index: number) => void;
  onClear?: () => void;
  maxDisplayItems?: number;
}

const entityTypeColors: Record<string, string> = {
  person: 'blue',
  organization: 'green',
  country: 'red',
  location: 'orange',
  event: 'purple',
};

const entityTypeLabels: Record<string, string> = {
  person: '人物',
  organization: '组织',
  country: '国家',
  location: '地点',
  event: '事件',
};

export function ExplorationPath({
  onEntitySelect,
  onClear,
  maxDisplayItems = 5,
}: ExplorationPathProps) {
  const { explorationPath, goToPathIndex, clearPath } = useGraphStore();

  const displayPath = useMemo(() => {
    if (explorationPath.length <= maxDisplayItems) {
      return explorationPath;
    }
    const startIndex = explorationPath.length - maxDisplayItems;
    return explorationPath.slice(startIndex);
  }, [explorationPath, maxDisplayItems]);

  const hasHiddenItems = explorationPath.length > maxDisplayItems;

  const handleItemClick = (index: number) => {
    const actualIndex = hasHiddenItems 
      ? index + (explorationPath.length - maxDisplayItems)
      : index;
    
    goToPathIndex(actualIndex);
    onEntitySelect?.(explorationPath[actualIndex], actualIndex);
  };

  const handleClear = () => {
    clearPath();
    onClear?.();
  };

  if (explorationPath.length === 0) {
    return null;
  }

  const breadcrumbItems = [
    {
      title: (
        <Tooltip title="返回起点">
          <Button 
            type="text" 
            size="small" 
            icon={<HomeOutlined />}
            onClick={() => handleItemClick(0)}
          />
        </Tooltip>
      ),
    },
    ...displayPath.map((entity, index) => ({
      title: (
        <Tooltip title={`${entityTypeLabels[entity.type] || '实体'}: ${entity.description || ''}`}>
          <Tag 
            color={entityTypeColors[entity.type] || 'default'}
            style={{ cursor: 'pointer', margin: 0 }}
            onClick={() => handleItemClick(hasHiddenItems ? index : index)}
          >
            {entity.name}
          </Tag>
        </Tooltip>
      ),
    })),
  ];

  return (
    <div style={{ 
      padding: '8px 16px', 
      background: '#fff', 
      borderBottom: '1px solid #f0f0f0',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
    }}>
      <span style={{ color: '#666', fontSize: '13px' }}>探索路径:</span>
      
      {hasHiddenItems && (
        <>
          <Tag style={{ margin: 0 }}>...</Tag>
          <RightOutlined style={{ fontSize: '10px', color: '#999' }} />
        </>
      )}
      
      <Breadcrumb
        separator={<RightOutlined style={{ fontSize: '10px', color: '#999' }} />}
        items={breadcrumbItems}
        style={{ flex: 1 }}
      />
      
      <Tooltip title="清空探索路径">
        <Button 
          type="text" 
          size="small"
          icon={<ClearOutlined />}
          onClick={handleClear}
        />
      </Tooltip>
    </div>
  );
}

interface ExplorationPathCompactProps {
  onEntitySelect?: (entity: Entity, index: number) => void;
}

export function ExplorationPathCompact({ onEntitySelect }: ExplorationPathCompactProps) {
  const { explorationPath, goToPathIndex } = useGraphStore();

  if (explorationPath.length === 0) {
    return null;
  }

  return (
    <Space 
      size={4} 
      style={{ 
        padding: '4px 8px', 
        background: '#f5f5f5', 
        borderRadius: 4,
        overflow: 'hidden',
      }}
    >
      {explorationPath.map((entity, index) => (
        <span key={entity.id}>
          <Tag 
            color={entityTypeColors[entity.type] || 'default'}
            style={{ 
              cursor: 'pointer', 
              margin: 0,
              maxWidth: '100px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            onClick={() => {
              goToPathIndex(index);
              onEntitySelect?.(entity, index);
            }}
          >
            {entity.name}
          </Tag>
          {index < explorationPath.length - 1 && (
            <RightOutlined style={{ fontSize: '10px', color: '#999', marginLeft: 4 }} />
          )}
        </span>
      ))}
    </Space>
  );
}
