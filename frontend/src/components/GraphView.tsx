import ReactECharts from 'echarts-for-react';
import { useMemo, useRef } from 'react';
import type { GraphData, Entity, Relation, GraphNode, GraphEdge } from '../types';
import {
  transformToGraphData,
  getEntityCategories,
  buildNodeTooltipContent,
  buildEdgeTooltipContent,
} from '../utils/graph';

interface GraphViewProps {
  data?: GraphData;
  entities?: Entity[];
  relations?: Relation[];
  focusEntityId?: string;
  onNodeClick?: (nodeId: string, entity: Entity) => void;
  onEdgeClick?: (edge: GraphEdge) => void;
  onNodeDrag?: (nodeId: string, x: number, y: number) => void;
  height?: string | number;
  loading?: boolean;
}

export function GraphView({
  data,
  entities = [],
  relations = [],
  focusEntityId,
  onNodeClick,
  onEdgeClick,
  onNodeDrag,
  height = '600px',
  loading = false,
}: GraphViewProps) {
  const chartRef = useRef<ReactECharts>(null);

  const graphData = useMemo(() => {
    if (data) {
      return data;
    }
    return transformToGraphData(entities, relations, focusEntityId);
  }, [data, entities, relations, focusEntityId]);

  const option = useMemo(() => ({
    tooltip: {
      trigger: 'item',
      confine: true,
      formatter: (params: unknown) => {
        const p = params as { dataType: string; data: GraphNode | GraphEdge };
        if (p.dataType === 'node') {
          return buildNodeTooltipContent(p.data as GraphNode);
        } else if (p.dataType === 'edge') {
          return buildEdgeTooltipContent(p.data as GraphEdge, graphData.nodes);
        }
        return '';
      },
      backgroundColor: 'rgba(50, 50, 50, 0.9)',
      borderColor: '#777',
      borderWidth: 1,
      padding: [10, 15],
      textStyle: {
        color: '#fff',
        fontSize: 13,
      },
    },
    legend: {
      data: ['人物', '组织', '国家', '地点', '事件'],
      orient: 'vertical',
      left: 10,
      top: 20,
      textStyle: {
        fontSize: 12,
      },
      itemGap: 10,
    },
    toolbox: {
      show: true,
      feature: {
        restore: {
          show: true,
          title: '重置视图',
        },
        saveAsImage: {
          show: true,
          title: '保存图片',
          pixelRatio: 2,
        },
      },
      right: 20,
      top: 10,
    },
    series: [
      {
        type: 'graph',
        layout: 'force',
        data: graphData.nodes,
        links: graphData.edges,
        categories: getEntityCategories(),
        roam: true,
        draggable: true,
        zoom: 1,
        scaleLimit: {
          min: 0.3,
          max: 3,
        },
        label: {
          show: true,
          position: 'right',
          formatter: '{b}',
          fontSize: 12,
          color: '#333',
        },
        labelLayout: {
          hideOverlap: true,
        },
        force: {
          repulsion: 200,
          edgeLength: [80, 200],
          gravity: 0.15,
          friction: 0.6,
          layoutAnimation: true,
        },
        emphasis: {
          focus: 'adjacency',
          blurScope: 'coordinateSystem',
          itemStyle: {
            shadowBlur: 20,
            shadowColor: 'rgba(0, 0, 0, 0.3)',
          },
          lineStyle: {
            width: 4,
          },
          label: {
            show: true,
            fontSize: 14,
            fontWeight: 'bold',
          },
        },
        blur: {
          itemStyle: {
            opacity: 0.3,
          },
          lineStyle: {
            opacity: 0.1,
          },
        },
        lineStyle: {
          curveness: 0.3,
          opacity: 0.8,
        },
        edgeSymbol: ['none', 'arrow'],
        edgeSymbolSize: [0, 8],
      },
    ],
    animationDuration: 1500,
    animationEasingUpdate: 'quinticInOut',
  }), [graphData]);

  const handleEvents = useMemo(() => ({
    click: (params: unknown) => {
      const p = params as { dataType: string; data: GraphNode | GraphEdge };
      if (p.dataType === 'node' && onNodeClick) {
        const node = p.data as GraphNode;
        const entity: Entity = {
          id: node.id,
          name: node.name,
          type: node.entityType,
        };
        onNodeClick(node.id, entity);
      } else if (p.dataType === 'edge' && onEdgeClick) {
        onEdgeClick(p.data as GraphEdge);
      }
    },
    mouseover: (params: unknown) => {
      const p = params as { dataType: string };
      if (p.dataType === 'edge') {
        const chartInstance = chartRef.current?.getEchartsInstance();
        if (chartInstance) {
          chartInstance.dispatchAction({
            type: 'showTip',
            seriesIndex: 0,
            dataIndex: (params as { dataIndex: number }).dataIndex,
          });
        }
      }
    },
    graphRoam: () => {},
    drag: (params: unknown) => {
      const p = params as { dataType: string; data: GraphNode };
      if (p.dataType === 'node' && onNodeDrag) {
        const node = p.data as GraphNode;
        if (node.x !== undefined && node.y !== undefined) {
          onNodeDrag(node.id, node.x, node.y);
        }
      }
    },
  }), [onNodeClick, onEdgeClick, onNodeDrag]);

  return (
    <div style={{ position: 'relative', width: '100%', height }}>
      {loading && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 10,
            background: 'rgba(255, 255, 255, 0.8)',
            padding: '20px 40px',
            borderRadius: '8px',
          }}
        >
          加载中...
        </div>
      )}
      <ReactECharts
        ref={chartRef}
        option={option}
        style={{ height: '100%', width: '100%' }}
        onEvents={handleEvents}
        opts={{
          renderer: 'canvas',
          devicePixelRatio: window.devicePixelRatio,
        }}
        notMerge={true}
        lazyUpdate={true}
      />
    </div>
  );
}

export function RelationLegend() {
  const relationTypes = [
    { type: 'ally', color: '#52c41a', label: '盟友' },
    { type: 'opponent', color: '#ff4d4f', label: '对手' },
    { type: 'colleague', color: '#1890ff', label: '同事' },
    { type: 'family', color: '#eb2f96', label: '家人' },
    { type: 'member_of', color: '#fa8c16', label: '成员' },
    { type: 'leader_of', color: '#722ed1', label: '领导' },
    { type: 'citizen_of', color: '#13c2c2', label: '公民' },
    { type: 'visiting', color: '#fadb14', label: '访问' },
    { type: 'based_in', color: '#a0d911', label: '位于' },
    { type: 'related', color: '#8c8c8c', label: '相关' },
  ];

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '12px',
        padding: '10px',
        background: '#fafafa',
        borderRadius: '4px',
      }}
    >
      {relationTypes.map(({ type, color, label }) => (
        <div key={type} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div
            style={{
              width: '24px',
              height: '3px',
              background: color,
              borderRadius: '2px',
            }}
          />
          <span style={{ fontSize: '12px', color: '#666' }}>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function EntityLegend() {
  const entityTypes = [
    { type: 'person', color: '#5470c6', label: '人物', shape: 'circle' },
    { type: 'organization', color: '#91cc75', label: '组织', shape: 'square' },
    { type: 'country', color: '#ee6666', label: '国家', shape: 'hexagon' },
    { type: 'location', color: '#fac858', label: '地点', shape: 'diamond' },
    { type: 'event', color: '#73c0de', label: '事件', shape: 'triangle' },
  ];

  const getShapeStyle = (shape: string, color: string): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      width: '16px',
      height: '16px',
      background: color,
    };

    switch (shape) {
      case 'circle':
        return { ...baseStyle, borderRadius: '50%' };
      case 'square':
        return { ...baseStyle, borderRadius: '2px' };
      case 'hexagon':
        return {
          ...baseStyle,
          clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
        };
      case 'diamond':
        return {
          ...baseStyle,
          transform: 'rotate(45deg)',
          width: '12px',
          height: '12px',
        };
      case 'triangle':
        return {
          width: 0,
          height: 0,
          background: 'transparent',
          borderLeft: '8px solid transparent',
          borderRight: '8px solid transparent',
          borderBottom: `14px solid ${color}`,
        };
      default:
        return baseStyle;
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '16px',
        padding: '10px',
        background: '#fafafa',
        borderRadius: '4px',
      }}
    >
      {entityTypes.map(({ type, color, label, shape }) => (
        <div key={type} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={getShapeStyle(shape, color)} />
          <span style={{ fontSize: '12px', color: '#666' }}>{label}</span>
        </div>
      ))}
    </div>
  );
}
