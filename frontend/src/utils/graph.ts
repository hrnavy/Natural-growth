import type { Entity, Relation, EntityType, RelationType, GraphNode, GraphEdge } from '../types';

export const ENTITY_COLORS: Record<EntityType, string> = {
  person: '#5470c6',
  organization: '#91cc75',
  country: '#ee6666',
  location: '#fac858',
  event: '#73c0de',
};

export const ENTITY_SYMBOLS: Record<EntityType, string> = {
  person: 'circle',
  organization: 'rect',
  country: 'polygon',
  location: 'diamond',
  event: 'triangle',
};

export const RELATION_COLORS: Record<RelationType, string> = {
  ally: '#52c41a',
  opponent: '#ff4d4f',
  colleague: '#1890ff',
  family: '#eb2f96',
  member_of: '#fa8c16',
  leader_of: '#722ed1',
  citizen_of: '#13c2c2',
  visiting: '#fadb14',
  based_in: '#a0d911',
  related: '#8c8c8c',
};

const WEAK_RELATION_THRESHOLD = 0.3;

export function transformToGraphData(
  entities: Entity[],
  relations: Relation[],
  focusEntityId?: string
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes = entities.map((entity) => {
    const relationCount = countEntityRelations(entity.id, relations);
    const isFocus = entity.id === focusEntityId;
    
    return {
      id: entity.id,
      name: entity.name,
      category: getEntityCategory(entity.type),
      entityType: entity.type,
      symbolSize: calculateNodeSize(relationCount),
      symbol: ENTITY_SYMBOLS[entity.type],
      value: relationCount,
      relationCount,
      isFocus,
      itemStyle: {
        color: ENTITY_COLORS[entity.type],
        borderColor: isFocus ? '#ff7f50' : undefined,
        borderWidth: isFocus ? 4 : 0,
      },
      label: {
        show: true,
        fontSize: isFocus ? 14 : 12,
        fontWeight: isFocus ? 'bold' as const : 'normal' as const,
      },
    };
  });

  const edges = relations.map((relation) => {
    const weight = relation.weight ?? 1;
    const isWeak = weight < WEAK_RELATION_THRESHOLD;
    
    return {
      source: relation.source_id,
      target: relation.target_id,
      value: weight,
      relationType: relation.relation_type,
      lineStyle: {
        width: calculateEdgeWidth(weight),
        color: RELATION_COLORS[relation.relation_type],
        type: isWeak ? 'dashed' as const : 'solid' as const,
        opacity: isWeak ? 0.5 : 0.8,
        curveness: 0.3,
      },
    };
  });

  return { nodes, edges };
}

function getEntityCategory(type: EntityType): number {
  const categories: EntityType[] = ['person', 'organization', 'country', 'location', 'event'];
  return categories.indexOf(type);
}

function countEntityRelations(entityId: string, relations: Relation[]): number {
  return relations.filter(
    (r) => r.source_id === entityId || r.target_id === entityId
  ).length;
}

function calculateNodeSize(relationCount: number): number {
  return Math.max(25, Math.min(60, 25 + relationCount * 4));
}

function calculateEdgeWidth(weight: number): number {
  return Math.max(1, Math.min(8, weight * 3));
}

export function formatEntityType(type: EntityType): string {
  const typeNames: Record<EntityType, string> = {
    person: '人物',
    organization: '组织',
    country: '国家',
    location: '地点',
    event: '事件',
  };
  return typeNames[type] || type;
}

export function formatRelationType(type: RelationType): string {
  const typeNames: Record<RelationType, string> = {
    ally: '盟友',
    opponent: '对手',
    colleague: '同事',
    family: '家人',
    member_of: '成员',
    leader_of: '领导',
    citizen_of: '公民',
    visiting: '访问',
    based_in: '位于',
    related: '相关',
  };
  return typeNames[type] || type;
}

export function getEntityLegendData(): Array<{ name: string; itemStyle: { color: string } }> {
  return [
    { name: '人物', itemStyle: { color: ENTITY_COLORS.person } },
    { name: '组织', itemStyle: { color: ENTITY_COLORS.organization } },
    { name: '国家', itemStyle: { color: ENTITY_COLORS.country } },
    { name: '地点', itemStyle: { color: ENTITY_COLORS.location } },
    { name: '事件', itemStyle: { color: ENTITY_COLORS.event } },
  ];
}

export function getEntityCategories(): Array<{ name: string; itemStyle: { color: string } }> {
  return [
    { name: '人物', itemStyle: { color: ENTITY_COLORS.person } },
    { name: '组织', itemStyle: { color: ENTITY_COLORS.organization } },
    { name: '国家', itemStyle: { color: ENTITY_COLORS.country } },
    { name: '地点', itemStyle: { color: ENTITY_COLORS.location } },
    { name: '事件', itemStyle: { color: ENTITY_COLORS.event } },
  ];
}

export function buildNodeTooltipContent(node: GraphNode): string {
  const lines = [
    `<strong>${node.name}</strong>`,
    `类型: ${formatEntityType(node.entityType)}`,
    `关系数量: ${node.relationCount ?? 0}`,
  ];
  
  if (node.isFocus) {
    lines.push('<em style="color: #ff7f50;">[当前焦点]</em>');
  }
  
  return lines.join('<br/>');
}

export function buildEdgeTooltipContent(edge: GraphEdge, nodes: GraphNode[]): string {
  const sourceNode = nodes.find(n => n.id === edge.source);
  const targetNode = nodes.find(n => n.id === edge.target);
  
  const lines = [
    `<strong>${sourceNode?.name || edge.source}</strong>`,
    `↓ ${formatRelationType(edge.relationType)}`,
    `<strong>${targetNode?.name || edge.target}</strong>`,
    `强度: ${edge.value?.toFixed(2) ?? 'N/A'}`,
  ];
  
  return lines.join('<br/>');
}

export function calculateGraphLayout(
  nodes: GraphNode[],
  _edges: GraphEdge[],
  width: number,
  height: number
): void {
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) / 3;
  
  nodes.forEach((node, index) => {
    if (node.isFocus) {
      return;
    }
    
    const angle = (2 * Math.PI * index) / nodes.length;
    node.x = centerX + radius * Math.cos(angle);
    node.y = centerY + radius * Math.sin(angle);
  });
}
