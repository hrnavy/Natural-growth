import axios from 'axios';
import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import type { ApiResponse, Entity, Relation, News, GraphData, Message } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export interface ChatRequest {
  message: string;
  context?: {
    currentEntity?: Entity | null;
    explorationPath?: Entity[];
  };
  conversationId?: string;
}

export interface ChatResponse {
  reply: string;
  suggestedQuestions?: string[];
  relatedEntities?: Entity[];
}

export interface SearchSuggestion {
  id: string;
  name: string;
  type: string;
  aliases?: string[];
  description?: string;
}

class ApiService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.client.interceptors.request.use(
      (config) => {
        console.log(`[API Request] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`, config.params);
        const token = localStorage.getItem('auth_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => {
        console.log(`[API Response] ${response.config.url}`, response.status);
        return response;
      },
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('auth_token');
        }
        console.error('[API Error]', {
          url: error.config?.url,
          baseURL: error.config?.baseURL,
          method: error.config?.method,
          status: error.response?.status,
          data: error.response?.data,
          message: error.message,
        });
        return Promise.reject(error);
      }
    );
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.get<ApiResponse<T>>(url, config);
      return response.data;
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.post<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  async put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.put<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.delete<ApiResponse<T>>(url, config);
      return response.data;
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  private handleError<T>(error: unknown): ApiResponse<T> {
    if (axios.isAxiosError(error)) {
      const errorMessage = error.response?.data?.error || error.response?.data?.message || error.message;
      return {
        success: false,
        error: errorMessage,
      };
    }
    return {
      success: false,
      error: 'Unknown error occurred',
    };
  }

  async getEntities(): Promise<ApiResponse<Entity[]>> {
    return this.get<Entity[]>('/entities');
  }

  async getEntity(id: string): Promise<ApiResponse<Entity>> {
    const response = await this.get<{
      entity: {
        entity_id: string;
        primary_name: string;
        entity_type: string;
        attributes?: Record<string, unknown>;
        article_count?: number;
      };
      names?: Array<{ name: string; name_type: string }>;
      relations?: Array<unknown>;
    }>(`/entities/${encodeURIComponent(id)}`);
    
    if (!response.success || !response.data) {
      return { success: false, error: response.error };
    }
    
    const entity = response.data.entity;
    return {
      success: true,
      data: {
        id: entity.entity_id,
        name: entity.primary_name,
        type: entity.entity_type as Entity['type'],
        description: entity.attributes?.description as string | undefined,
        properties: entity.attributes,
      },
    };
  }

  async searchEntities(query: string, limit: number = 10): Promise<ApiResponse<Entity[]>> {
    return this.get<Entity[]>('/entities', { params: { name: query, limit } });
  }

  async getSearchSuggestions(query: string): Promise<ApiResponse<SearchSuggestion[]>> {
    return this.get<SearchSuggestion[]>('/entities', { params: { name: query, limit: 5 } });
  }

  async getRelations(): Promise<ApiResponse<Relation[]>> {
    return this.get<Relation[]>('/relations');
  }

  async getEntityRelations(entityId: string): Promise<ApiResponse<Relation[]>> {
    return this.get<Relation[]>(`/entities/${encodeURIComponent(entityId)}/relations`);
  }

  async getGraphData(entityId?: string, depth: number = 2): Promise<ApiResponse<GraphData>> {
    const params: Record<string, unknown> = { depth };
    if (entityId) {
      params.entity_id = entityId;
    }
    return this.get<GraphData>('/graph', { params });
  }

  async getNews(entityId?: string, days: number = 30, limit: number = 50): Promise<ApiResponse<News[]>> {
    const params: Record<string, unknown> = { days, limit };
    if (entityId) {
      params.entity_id = entityId;
    }
    return this.get<News[]>('/news', { params });
  }

  async queryNaturalLanguage(query: string): Promise<ApiResponse<GraphData>> {
    return this.post<GraphData>('/query', { query });
  }

  async sendChatMessage(request: ChatRequest): Promise<ApiResponse<ChatResponse>> {
    return this.post<ChatResponse>('/chat', request);
  }

  async getChatHistory(conversationId: string): Promise<ApiResponse<Message[]>> {
    return this.get<Message[]>(`/chat/history/${conversationId}`);
  }

  async getQuickQuestions(entityId?: string): Promise<ApiResponse<string[]>> {
    const params = entityId ? { entity_id: entityId } : {};
    return this.get<string[]>('/chat/quick-questions', { params });
  }

  async exploreEntity(entityId: string, fromEntityId?: string): Promise<ApiResponse<{
    entity: Entity;
    graphData: GraphData;
    suggestions: string[];
  }>> {
    const response = await this.getEntity(entityId);
    if (!response.success || !response.data) {
      return { success: false, error: response.error };
    }
    const relationsResponse = await this.getEntityRelations(entityId);
    return {
      success: true,
      data: {
        entity: response.data,
        graphData: { nodes: [], edges: [] },
        suggestions: [],
      },
    };
  }

  async checkHealth(): Promise<ApiResponse<{ status: string; version: string }>> {
    return this.get('/health');
  }

  async getStatistics(): Promise<ApiResponse<{
    entity_count: number;
    relation_count: number;
    article_count: number;
    mention_count: number;
  }>> {
    return this.get('/statistics');
  }

  async getTypes(): Promise<ApiResponse<{
    entity_types: string[];
    relation_types: string[];
  }>> {
    return this.get('/types');
  }
}

export const apiService = new ApiService();
