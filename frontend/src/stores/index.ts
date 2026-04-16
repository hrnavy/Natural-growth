import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Entity, Relation, Message, GraphData } from '../types';

interface GraphState {
  entities: Entity[];
  relations: Relation[];
  graphData: GraphData;
  selectedEntity: Entity | null;
  selectedRelation: Relation | null;
  explorationPath: Entity[];
  isLoading: boolean;
  error: string | null;
  
  setEntities: (entities: Entity[]) => void;
  setRelations: (relations: Relation[]) => void;
  setGraphData: (data: GraphData) => void;
  setSelectedEntity: (entity: Entity | null) => void;
  setSelectedRelation: (relation: Relation | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  addEntity: (entity: Entity) => void;
  addRelation: (relation: Relation) => void;
  pushToPath: (entity: Entity) => void;
  popFromPath: () => Entity | undefined;
  goToPathIndex: (index: number) => void;
  clearPath: () => void;
  reset: () => void;
}

export const useGraphStore = create<GraphState>((set, get) => ({
  entities: [],
  relations: [],
  graphData: { nodes: [], edges: [] },
  selectedEntity: null,
  selectedRelation: null,
  explorationPath: [],
  isLoading: false,
  error: null,
  
  setEntities: (entities) => set({ entities }),
  setRelations: (relations) => set({ relations }),
  setGraphData: (graphData) => set({ graphData }),
  setSelectedEntity: (selectedEntity) => set({ selectedEntity }),
  setSelectedRelation: (selectedRelation) => set({ selectedRelation }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  addEntity: (entity) => set((state) => ({ 
    entities: [...state.entities, entity] 
  })),
  addRelation: (relation) => set((state) => ({ 
    relations: [...state.relations, relation] 
  })),
  pushToPath: (entity) => set((state) => {
    const lastEntity = state.explorationPath[state.explorationPath.length - 1];
    if (lastEntity?.id === entity.id) {
      return state;
    }
    return { 
      explorationPath: [...state.explorationPath, entity],
      selectedEntity: entity,
    };
  }),
  popFromPath: () => {
    const state = get();
    if (state.explorationPath.length <= 1) {
      return undefined;
    }
    const newPath = state.explorationPath.slice(0, -1);
    const newSelectedEntity = newPath[newPath.length - 1] || null;
    set({ 
      explorationPath: newPath,
      selectedEntity: newSelectedEntity,
    });
    return state.explorationPath[state.explorationPath.length - 1];
  },
  goToPathIndex: (index) => set((state) => {
    if (index < 0 || index >= state.explorationPath.length) {
      return state;
    }
    const newPath = state.explorationPath.slice(0, index + 1);
    return { 
      explorationPath: newPath,
      selectedEntity: newPath[index],
    };
  }),
  clearPath: () => set({ 
    explorationPath: [],
    selectedEntity: null,
  }),
  reset: () => set({
    entities: [],
    relations: [],
    graphData: { nodes: [], edges: [] },
    selectedEntity: null,
    selectedRelation: null,
    explorationPath: [],
    isLoading: false,
    error: null,
  }),
}));

interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  conversationId: string | null;
  
  addMessage: (message: Message) => void;
  setMessages: (messages: Message[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearMessages: () => void;
  setConversationId: (id: string | null) => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      isLoading: false,
      error: null,
      conversationId: null,
      
      addMessage: (message) => set((state) => ({ 
        messages: [...state.messages, message] 
      })),
      setMessages: (messages) => set({ messages }),
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      clearMessages: () => set({ messages: [] }),
      setConversationId: (conversationId) => set({ conversationId }),
    }),
    {
      name: 'chat-storage',
      partialize: (state) => ({ 
        conversationId: state.conversationId,
      }),
    }
  )
);

interface UIState {
  isMobile: boolean;
  sidebarCollapsed: boolean;
  showEntityDetail: boolean;
  
  setIsMobile: (isMobile: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setShowEntityDetail: (show: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  isMobile: typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  sidebarCollapsed: false,
  showEntityDetail: true,
  
  setIsMobile: (isMobile) => set({ isMobile }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setShowEntityDetail: (showEntityDetail) => set({ showEntityDetail }),
}));
