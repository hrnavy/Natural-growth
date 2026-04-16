export interface Entity {
  id: string;
  name: string;
  type: EntityType;
  description?: string;
  properties?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

export type EntityType = 'person' | 'organization' | 'country' | 'location' | 'event';

export interface Relation {
  id: string;
  source_id: string;
  target_id: string;
  relation_type: RelationType;
  weight?: number;
  description?: string;
  properties?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

export type RelationType = 
  | 'ally' 
  | 'opponent' 
  | 'colleague' 
  | 'family' 
  | 'member_of' 
  | 'leader_of' 
  | 'citizen_of' 
  | 'visiting' 
  | 'based_in' 
  | 'related';

export interface News {
  id: string;
  title: string;
  content: string;
  source?: string;
  url?: string;
  published_at?: string;
  entities?: Entity[];
  relations?: Relation[];
  created_at?: string;
  updated_at?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GraphNode {
  id: string;
  name: string;
  category: number;
  entityType: EntityType;
  symbolSize?: number;
  value?: number;
  symbol?: string;
  itemStyle?: {
    color?: string;
    borderColor?: string;
    borderWidth?: number;
  };
  label?: {
    show?: boolean;
    fontSize?: number;
    fontWeight?: 'normal' | 'bold' | 'bolder' | 'lighter' | number;
  };
  isFocus?: boolean;
  relationCount?: number;
  x?: number;
  y?: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  value?: number;
  relationType: RelationType;
  lineStyle?: {
    width?: number;
    color?: string;
    type?: 'solid' | 'dashed' | 'dotted';
    opacity?: number;
    curveness?: number;
  };
  label?: {
    show?: boolean;
    formatter?: string;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface WebSocketMessage {
  type: 'query_result' | 'graph_update' | 'error' | 'status';
  payload: unknown;
  timestamp: string;
}
