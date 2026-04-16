import { useState, useCallback, useEffect } from 'react';
import { apiService } from '../services/api';
import { useGraphStore } from '../stores';
import { transformToGraphData } from '../utils/graph';
import type { Entity, Relation, GraphData } from '../types';

interface UseGraphQueryOptions {
  autoFetch?: boolean;
  initialEntityId?: string;
  depth?: number;
}

interface GraphQueryResult {
  isLoading: boolean;
  error: string | null;
  focusEntityId: string | null;
  queryGraph: (entityId?: string, depth?: number) => Promise<void>;
  queryNaturalLanguage: (query: string) => Promise<void>;
  fetchEntities: () => Promise<void>;
  fetchRelations: () => Promise<void>;
  setFocusEntity: (entityId: string | null) => void;
  refreshGraph: () => Promise<void>;
  searchEntities: (query: string) => Promise<Entity[]>;
  getEntityRelations: (entityId: string) => Promise<Relation[]>;
}

export function useGraphQuery(options: UseGraphQueryOptions = {}): GraphQueryResult {
  const { autoFetch = false, initialEntityId, depth = 2 } = options;
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusEntityId, setFocusEntityId] = useState<string | null>(initialEntityId ?? null);
  
  const { 
    setGraphData, 
    setEntities, 
    setRelations,
    entities,
    relations,
    setSelectedEntity,
  } = useGraphStore();

  const updateGraphWithFocus = useCallback((
    newEntities: Entity[],
    newRelations: Relation[],
    focusId: string | null
  ) => {
    const graphData = transformToGraphData(newEntities, newRelations, focusId ?? undefined);
    setGraphData(graphData);
  }, [setGraphData]);

  const queryGraph = useCallback(async (entityId?: string, queryDepth: number = depth) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiService.getGraphData(entityId, queryDepth);
      if (response.success && response.data) {
        const graphData = response.data;
        
        if (entityId) {
          setFocusEntityId(entityId);
        }
        
        setGraphData(graphData);
        
        const uniqueEntities = extractEntitiesFromGraph(graphData);
        const uniqueRelations = extractRelationsFromGraph(graphData);
        
        setEntities(uniqueEntities);
        setRelations(uniqueRelations);
      } else {
        setError(response.error || '获取图谱数据失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误');
    } finally {
      setIsLoading(false);
    }
  }, [depth, setGraphData, setEntities, setRelations]);

  const queryNaturalLanguage = useCallback(async (query: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiService.queryNaturalLanguage(query);
      if (response.success && response.data) {
        setGraphData(response.data);
        
        const uniqueEntities = extractEntitiesFromGraph(response.data);
        const uniqueRelations = extractRelationsFromGraph(response.data);
        
        setEntities(uniqueEntities);
        setRelations(uniqueRelations);
      } else {
        setError(response.error || '处理查询失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误');
    } finally {
      setIsLoading(false);
    }
  }, [setGraphData, setEntities, setRelations]);

  const fetchEntities = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiService.getEntities();
      if (response.success && response.data) {
        setEntities(response.data);
      } else {
        setError(response.error || '获取实体列表失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误');
    } finally {
      setIsLoading(false);
    }
  }, [setEntities]);

  const fetchRelations = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiService.getRelations();
      if (response.success && response.data) {
        setRelations(response.data);
      } else {
        setError(response.error || '获取关系列表失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误');
    } finally {
      setIsLoading(false);
    }
  }, [setRelations]);

  const setFocusEntity = useCallback((entityId: string | null) => {
    setFocusEntityId(entityId);
    
    if (entities.length > 0) {
      updateGraphWithFocus(entities, relations, entityId);
    }
    
    if (entityId) {
      const entity = entities.find(e => e.id === entityId);
      if (entity) {
        setSelectedEntity(entity);
      }
    } else {
      setSelectedEntity(null);
    }
  }, [entities, relations, updateGraphWithFocus, setSelectedEntity]);

  const refreshGraph = useCallback(async () => {
    if (focusEntityId) {
      await queryGraph(focusEntityId);
    } else {
      await Promise.all([fetchEntities(), fetchRelations()]);
      if (entities.length > 0) {
        updateGraphWithFocus(entities, relations, focusEntityId);
      }
    }
  }, [focusEntityId, queryGraph, fetchEntities, fetchRelations, entities, relations, updateGraphWithFocus]);

  const searchEntities = useCallback(async (query: string): Promise<Entity[]> => {
    try {
      const response = await apiService.searchEntities(query);
      if (response.success && response.data) {
        return response.data;
      }
      return [];
    } catch {
      return [];
    }
  }, []);

  const getEntityRelations = useCallback(async (entityId: string): Promise<Relation[]> => {
    try {
      const response = await apiService.getEntityRelations(entityId);
      if (response.success && response.data) {
        return response.data;
      }
      return [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    if (autoFetch) {
      if (initialEntityId) {
        queryGraph(initialEntityId);
      } else {
        fetchEntities();
        fetchRelations();
      }
    }
  }, [autoFetch, initialEntityId, queryGraph, fetchEntities, fetchRelations]);

  return {
    isLoading,
    error,
    focusEntityId,
    queryGraph,
    queryNaturalLanguage,
    fetchEntities,
    fetchRelations,
    setFocusEntity,
    refreshGraph,
    searchEntities,
    getEntityRelations,
  };
}

function extractEntitiesFromGraph(graphData: GraphData): Entity[] {
  const entityMap = new Map<string, Entity>();
  
  graphData.nodes.forEach(node => {
    if (!entityMap.has(node.id)) {
      entityMap.set(node.id, {
        id: node.id,
        name: node.name,
        type: node.entityType || 'person',
      });
    }
  });
  
  return Array.from(entityMap.values());
}

function extractRelationsFromGraph(graphData: GraphData): Relation[] {
  return graphData.edges.map((edge, index) => ({
    id: `relation-${index}`,
    source_id: edge.source,
    target_id: edge.target,
    relation_type: edge.relationType || 'related',
    weight: edge.value,
  }));
}
