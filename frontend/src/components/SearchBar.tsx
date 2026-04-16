import { Input, Button, Space, Spin, Alert, AutoComplete, Tag, Typography } from 'antd';
import { SearchOutlined, LoadingOutlined } from '@ant-design/icons';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { apiService, type SearchSuggestion } from '../services/api';
import type { Entity } from '../types';

const { Text } = Typography;

interface SearchBarProps {
  onSearch: (query: string) => void;
  onEntitySelect?: (entity: Entity) => void;
  placeholder?: string;
  loading?: boolean;
  error?: string | null;
  showSuggestions?: boolean;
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

export function SearchBar({ 
  onSearch, 
  onEntitySelect,
  placeholder = '输入实体名称或自然语言查询...', 
  loading = false,
  error = null,
  showSuggestions = true,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSuggestions = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim() || !showSuggestions) {
      setSuggestions([]);
      return;
    }

    setSuggestionsLoading(true);
    try {
      const response = await apiService.getSearchSuggestions(searchQuery);
      if (response.success && response.data) {
        setSuggestions(response.data);
        setIsOpen(response.data.length > 0);
      } else {
        setSuggestions([]);
      }
    } catch {
      setSuggestions([]);
    } finally {
      setSuggestionsLoading(false);
    }
  }, [showSuggestions]);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (query.trim() && showSuggestions) {
      debounceRef.current = setTimeout(() => {
        fetchSuggestions(query);
      }, 300);
    } else {
      setSuggestions([]);
      setIsOpen(false);
    }

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query, fetchSuggestions, showSuggestions]);

  const handleSearch = useCallback(() => {
    if (query.trim()) {
      setIsOpen(false);
      onSearch(query.trim());
    }
  }, [query, onSearch]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const handleSelect = useCallback((value: string, option: unknown) => {
    const selectedOption = option as { entity: Entity };
    if (selectedOption.entity && onEntitySelect) {
      setQuery(selectedOption.entity.name);
      setIsOpen(false);
      onEntitySelect(selectedOption.entity);
    } else {
      setQuery(value);
      onSearch(value);
    }
  }, [onEntitySelect, onSearch]);

  const options = useMemo(() => {
    return suggestions.map((suggestion) => ({
      value: suggestion.name,
      label: (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space>
            <Tag color={entityTypeColors[suggestion.type] || 'default'}>
              {entityTypeLabels[suggestion.type] || suggestion.type}
            </Tag>
            <Text strong>{suggestion.name}</Text>
          </Space>
          {suggestion.aliases && suggestion.aliases.length > 0 && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {suggestion.aliases.slice(0, 2).join(', ')}
            </Text>
          )}
        </div>
      ),
      entity: {
        id: suggestion.id,
        name: suggestion.name,
        type: suggestion.type as Entity['type'],
        description: suggestion.description,
      },
    }));
  }, [suggestions]);

  return (
    <div style={{ width: '100%' }}>
      <Space.Compact style={{ width: '100%' }}>
        <AutoComplete
          style={{ flex: 1 }}
          options={options}
          value={query}
          onChange={(value) => setQuery(value)}
          onSelect={handleSelect}
          onInputKeyDown={handleKeyPress}
          open={isOpen && suggestions.length > 0}
          onDropdownVisibleChange={(visible) => {
            if (!visible) setIsOpen(false);
          }}
        >
          <Input
            size="large"
            placeholder={placeholder}
            prefix={loading || suggestionsLoading ? <Spin indicator={<LoadingOutlined spin />} /> : <SearchOutlined />}
            disabled={loading}
            onFocus={() => {
              if (suggestions.length > 0) setIsOpen(true);
            }}
          />
        </AutoComplete>
        <Button 
          type="primary" 
          size="large" 
          onClick={handleSearch}
          loading={loading}
        >
          搜索
        </Button>
      </Space.Compact>
      {error && (
        <Alert 
          message={error} 
          type="error" 
          showIcon 
          style={{ marginTop: 8 }} 
        />
      )}
    </div>
  );
}

interface SimpleSearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
  loading?: boolean;
}

export function SimpleSearchBar({ 
  onSearch, 
  placeholder = '搜索...', 
  loading = false,
}: SimpleSearchBarProps) {
  const [query, setQuery] = useState('');

  const handleSearch = () => {
    if (query.trim()) {
      onSearch(query.trim());
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <Input
      placeholder={placeholder}
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      onKeyPress={handleKeyPress}
      prefix={loading ? <LoadingOutlined /> : <SearchOutlined />}
      suffix={
        <Button type="primary" size="small" onClick={handleSearch} loading={loading}>
          搜索
        </Button>
      }
      disabled={loading}
    />
  );
}
