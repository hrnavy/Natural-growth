import { Card, Descriptions, Tag, Typography, Space } from 'antd';
import type { Entity, Relation } from '../types';
import { formatEntityType, formatRelationType, ENTITY_COLORS } from '../utils/graph';

const { Text } = Typography;

interface EntityDetailProps {
  entity: Entity | null;
  relations?: Relation[];
  onRelationClick?: (relation: Relation) => void;
}

export function EntityDetail({ entity, relations = [], onRelationClick }: EntityDetailProps) {
  if (!entity) {
    return (
      <Card title="实体详情">
        <Text type="secondary">请选择一个实体查看详情</Text>
      </Card>
    );
  }

  const entityRelations = relations.filter(
    (r) => r.source_id === entity.id || r.target_id === entity.id
  );

  return (
    <Card 
      title={
        <Space>
          <span>{entity.name}</span>
          <Tag color={ENTITY_COLORS[entity.type]}>
            {formatEntityType(entity.type)}
          </Tag>
        </Space>
      }
    >
      <Descriptions column={1} size="small">
        <Descriptions.Item label="ID">{entity.id}</Descriptions.Item>
        <Descriptions.Item label="名称">{entity.name}</Descriptions.Item>
        <Descriptions.Item label="类型">
          <Tag color={ENTITY_COLORS[entity.type]}>
            {formatEntityType(entity.type)}
          </Tag>
        </Descriptions.Item>
        {entity.description && (
          <Descriptions.Item label="描述">{entity.description}</Descriptions.Item>
        )}
        {entity.created_at && (
          <Descriptions.Item label="创建时间">
            {new Date(entity.created_at).toLocaleString()}
          </Descriptions.Item>
        )}
      </Descriptions>

      {entityRelations.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <Text strong>关联关系 ({entityRelations.length})</Text>
          <div style={{ marginTop: 8 }}>
            {entityRelations.map((relation) => (
              <Tag 
                key={relation.id}
                style={{ marginBottom: 4, cursor: 'pointer' }}
                onClick={() => onRelationClick?.(relation)}
              >
                {formatRelationType(relation.relation_type)}
              </Tag>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
