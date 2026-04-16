# 关系图谱 Agent API 文档

## 概述

关系图谱 Agent API 提供 RESTful 接口和 WebSocket 接口，支持实体搜索、关系查询、新闻检索和智能对话等功能。

**基础地址**: `http://localhost:8000`

**API 文档**: `http://localhost:8000/docs` (Swagger UI)

## 通用说明

### 响应格式

所有接口统一返回 JSON 格式：

**成功响应**:
```json
{
  "data": "<响应数据>",
  "success": true
}
```

**错误响应**:
```json
{
  "error": "错误类型",
  "message": "错误描述",
  "detail": "详细信息（可选）"
}
```

### 错误码说明

| 错误码 | 说明 |
|--------|------|
| HTTP_400 | 请求参数错误 |
| HTTP_404 | 资源不存在 |
| HTTP_500 | 服务器内部错误 |
| DATABASE_ERROR | 数据库操作失败 |
| INTERNAL_ERROR | 未知错误 |

---

## REST API

### 1. 根路径

获取 API 基本信息。

**请求**:
```
GET /
```

**响应示例**:
```json
{
  "name": "关系图谱Agent API",
  "version": "1.0.0",
  "docs": "/docs",
  "openapi": "/openapi.json"
}
```

---

### 2. 健康检查

检查 API 服务状态。

**请求**:
```
GET /health
```

**成功响应**:
```json
{
  "status": "healthy",
  "database": "connected",
  "entity_count": 1234
}
```

**失败响应** (HTTP 503):
```json
{
  "status": "unhealthy",
  "database": "disconnected",
  "error": "连接失败原因"
}
```

---

### 3. 搜索实体

根据名称搜索实体，支持中英文和别名模糊匹配。

**请求**:
```
GET /api/entities?name={keyword}&limit={limit}
```

**参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| name | string | 是 | - | 搜索关键词 |
| limit | integer | 否 | 20 | 返回数量（1-100） |

**响应示例**:
```json
[
  {
    "entity": {
      "entity_id": "person:张三",
      "primary_name": "张三",
      "entity_type": "person",
      "attributes": {
        "country": "中国",
        "occupation": "企业家"
      },
      "first_seen": "2024-01-01T00:00:00",
      "last_seen": "2024-12-01T00:00:00",
      "article_count": 42
    },
    "matched_name": "张三",
    "name_type": "primary"
  }
]
```

**字段说明**:

| 字段 | 类型 | 说明 |
|------|------|------|
| entity.entity_id | string | 实体唯一标识，格式为 `类型:标准化名称` |
| entity.primary_name | string | 主名称/标准名称 |
| entity.entity_type | string | 实体类型：person/organization/country/location/event |
| entity.attributes | object | 扩展属性 |
| entity.article_count | integer | 关联文章数量 |
| matched_name | string | 匹配到的名称 |
| name_type | string | 名称类型：primary/alias/translation |

---

### 4. 获取实体详情

根据实体 ID 获取详细信息，包括名称变体和关系列表。

**请求**:
```
GET /api/entities/{entity_id}
```

**路径参数**:

| 参数 | 类型 | 说明 |
|------|------|------|
| entity_id | string | 实体 ID（需 URL 编码） |

**响应示例**:
```json
{
  "entity": {
    "entity_id": "person:张三",
    "primary_name": "张三",
    "entity_type": "person",
    "attributes": {},
    "article_count": 42
  },
  "names": [
    {
      "entity_id": "person:张三",
      "name": "张三",
      "name_type": "primary",
      "language": "zh",
      "confidence": 1.0
    },
    {
      "entity_id": "person:张三",
      "name": "Zhang San",
      "name_type": "translation",
      "language": "en",
      "confidence": 0.95
    }
  ],
  "relations": [
    {
      "entity1_id": "person:张三",
      "entity2_id": "organization:ABC公司",
      "relation_type": "隶属",
      "strength": 0.9,
      "evidence_count": 5,
      "latest_claim_date": "2024-11-15",
      "latest_evidence": "张三担任ABC公司CEO",
      "entity1_name": "张三",
      "entity2_name": "ABC公司"
    }
  ]
}
```

**错误响应**:
```json
{
  "error": "HTTP_404",
  "message": "实体不存在: person:张三"
}
```

---

### 5. 获取实体关系

获取指定实体的所有直接关系。

**请求**:
```
GET /api/entities/{entity_id}/relations
```

**响应示例**:
```json
[
  {
    "entity1_id": "person:张三",
    "entity2_id": "organization:ABC公司",
    "relation_type": "隶属",
    "strength": 0.9,
    "evidence_count": 5,
    "latest_claim_date": "2024-11-15",
    "latest_evidence": "张三担任ABC公司CEO",
    "entity1_name": "张三",
    "entity2_name": "ABC公司"
  }
]
```

---

### 6. 获取关系详情

查询两个指定实体之间的所有关系记录。

**请求**:
```
GET /api/relations?entity1={id1}&entity2={id2}
```

**参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| entity1 | string | 是 | 实体1 ID |
| entity2 | string | 是 | 实体2 ID |

**响应示例**:
```json
[
  {
    "relation_type": "合作",
    "strength": 0.85,
    "evidence": "双方签署战略合作协议",
    "claim_date": "2024-10-20",
    "article_title": "张三公司与李四集团达成合作",
    "article_link": "https://example.com/news/123",
    "article_published_at": "2024-10-20T08:00:00"
  }
]
```

---

### 7. 获取实体相关新闻

获取指定实体相关的新闻文章。

**请求**:
```
GET /api/news?entity_id={id}&days={days}&limit={limit}
```

**参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| entity_id | string | 是 | - | 实体 ID |
| days | integer | 否 | 30 | 查询最近 N 天（1-365） |
| limit | integer | 否 | 50 | 返回数量（1-200） |

**响应示例**:
```json
[
  {
    "news": {
      "article_id": 123,
      "title": "张三出席行业峰会",
      "content": "新闻正文...",
      "summary": "新闻摘要",
      "link": "https://example.com/news/123",
      "published_at": "2024-11-20T10:00:00",
      "source": "财经日报",
      "categories": "科技,商业",
      "keywords": "张三,峰会,科技"
    },
    "mention_role": "primary",
    "mention_context": "张三在峰会上发表了重要讲话"
  }
]
```

**mention_role 说明**:

| 值 | 说明 |
|------|------|
| primary | 主要实体 |
| secondary | 次要实体 |
| mentioned | 仅提及 |

---

### 8. 获取统计信息

获取数据库统计信息。

**请求**:
```
GET /api/statistics
```

**响应示例**:
```json
{
  "entity_count": 5000,
  "relation_count": 15000,
  "article_count": 20000,
  "mention_count": 50000
}
```

---

### 9. 获取类型列表

获取所有实体类型和关系类型。

**请求**:
```
GET /api/types
```

**响应示例**:
```json
{
  "entity_types": ["person", "organization", "country", "location", "event"],
  "relation_types": ["合作", "竞争", "隶属", "投资", "亲属"]
}
```

---

### 10. 配置 API Key

配置 LLM 服务的 API Key。

**请求**:
```
POST /api/chat/configure?api_key={key}
```

**参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| api_key | string | 是 | ModelScope API Key |

**响应示例**:
```json
{
  "status": "configured",
  "message": "API Key已配置"
}
```

---

## WebSocket API

### 对话接口

WebSocket 端点用于实时对话交互。

**连接地址**: `ws://localhost:8000/api/chat`

### 消息格式

所有消息使用 JSON 格式。

#### 客户端消息类型

##### 1. 发送聊天消息

```json
{
  "type": "message",
  "content": "张三和李四是什么关系？"
}
```

##### 2. 设置当前实体

```json
{
  "type": "set_entity",
  "entity_id": "person:张三"
}
```

##### 3. 清空对话历史

```json
{
  "type": "clear"
}
```

##### 4. 完全清空上下文

```json
{
  "type": "clear_all"
}
```

#### 服务端响应类型

##### 1. 流式文本

```json
{
  "type": "text",
  "content": "根据资料显示..."
}
```

##### 2. 消息完成

```json
{
  "type": "done"
}
```

##### 3. 上下文更新

```json
{
  "type": "context_update",
  "content": "已切换到实体: 张三",
  "entity": {
    "entity_id": "person:张三",
    "primary_name": "张三",
    "entity_type": "person"
  }
}
```

##### 4. 错误信息

```json
{
  "type": "error",
  "content": "错误描述"
}
```

### 交互流程示例

```
客户端 -> 服务端: {"type": "set_entity", "entity_id": "person:张三"}
服务端 -> 客户端: {"type": "context_update", "content": "已切换到实体: 张三", ...}

客户端 -> 服务端: {"type": "message", "content": "他的主要合作伙伴有哪些？"}
服务端 -> 客户端: {"type": "text", "content": "根据"}
服务端 -> 客户端: {"type": "text", "content": "数据"}
服务端 -> 客户端: {"type": "text", "content": "库记录..."}
服务端 -> 客户端: {"type": "done"}

客户端 -> 服务端: {"type": "clear"}
服务端 -> 客户端: {"type": "context_update", "content": "对话历史已清空"}
```

---

## 数据模型

### Entity（实体）

| 字段 | 类型 | 说明 |
|------|------|------|
| entity_id | string | 实体唯一标识 |
| primary_name | string | 主名称 |
| entity_type | string | 实体类型 |
| attributes | object | 扩展属性 |
| first_seen | datetime | 首次出现时间 |
| last_seen | datetime | 最后出现时间 |
| article_count | integer | 关联文章数量 |

### Relation（关系）

| 字段 | 类型 | 说明 |
|------|------|------|
| entity1_id | string | 实体1 ID |
| entity2_id | string | 实体2 ID |
| relation_type | string | 关系类型 |
| strength | float | 关系强度（0-1） |
| evidence_count | integer | 证据数量 |
| latest_claim_date | datetime | 最新声明日期 |
| latest_evidence | string | 最新证据片段 |

### News（新闻）

| 字段 | 类型 | 说明 |
|------|------|------|
| article_id | integer | 文章 ID |
| title | string | 标题 |
| content | string | 内容 |
| summary | string | 摘要 |
| link | string | 链接 |
| published_at | datetime | 发布时间 |
| source | string | 来源 |
| categories | string | 分类 |
| keywords | string | 关键词 |

---

## CORS 配置

API 默认允许所有来源访问。生产环境建议配置具体域名：

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://your-domain.com"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 限流说明

当前版本未实现限流。生产环境建议添加：

- IP 限流：防止恶意请求
- 用户限流：保护 API 资源
- WebSocket 连接数限制

---

## 版本历史

### v1.0.0 (2024-12)

- 初始版本发布
- 支持实体搜索、关系查询
- 支持 WebSocket 对话
- 支持新闻检索
