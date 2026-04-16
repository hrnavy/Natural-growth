# 关系图谱 Agent

一个基于大语言模型的智能关系图谱探索系统，支持实体搜索、关系分析、新闻查询和自然语言对话。

## 项目简介

关系图谱 Agent 是一个全栈应用，将知识图谱与 LLM 能力结合，提供：

- **实体搜索**：支持中英文和别名模糊匹配
- **关系图谱**：可视化展示实体间的关系网络
- **智能对话**：基于上下文的自然语言问答
- **新闻追踪**：查询实体相关的新闻动态

## 技术栈

### 后端
- **Python 3.13+**：主要开发语言
- **FastAPI**：高性能 Web 框架
- **SQLite**：轻量级数据库
- **ms-agent**：LLM Agent 框架
- **Pydantic**：数据验证和序列化
- **Uvicorn**：ASGI 服务器

### 前端
- **React 19**：UI 框架
- **TypeScript**：类型安全
- **Ant Design**：UI 组件库
- **ECharts**：图谱可视化
- **Zustand**：状态管理
- **Vite**：构建工具

## 项目结构

```
relation-graph-agent/
├── backend/                 # 后端代码
│   ├── api.py              # FastAPI 路由定义
│   ├── models.py           # 数据模型
│   ├── database.py         # 数据库访问层
│   ├── chat_agent.py       # LLM Agent 实现
│   ├── context.py          # 对话上下文管理
│   ├── prompts.py          # 提示词模板
│   └── run.py              # 启动脚本
├── frontend/               # 前端代码
│   ├── src/
│   │   ├── components/     # React 组件
│   │   ├── hooks/          # 自定义 Hooks
│   │   ├── services/       # API 服务
│   │   ├── stores/         # 状态管理
│   │   ├── types/          # TypeScript 类型
│   │   └── utils/          # 工具函数
│   ├── public/             # 静态资源
│   └── package.json        # 依赖配置
├── Dockerfile              # Docker 镜像配置
├── docker-compose.yml      # Docker Compose 配置
├── start.bat               # Windows 启动脚本
├── start.sh                # Linux/Mac 启动脚本
├── dev.bat                 # 开发环境启动脚本
└── .env.example            # 环境变量示例
```

## 安装步骤

### 前置要求

- Python 3.13+
- Node.js 18+
- uv（Python 包管理器）
- ModelScope API Key

### 1. 克隆项目

```bash
git clone <repository-url>
cd relation-graph-agent
```

### 2. 后端安装

```bash
# 使用 uv 创建虚拟环境并安装依赖
cd backend
uv venv
uv pip install -e .
```

### 3. 前端安装

```bash
cd frontend
npm install
```

### 4. 配置环境变量

```bash
# 复制环境变量示例
cp .env.example .env

# 编辑 .env 文件，填入你的配置
# 必须配置 MODELSCOPE_API_KEY
```

### 5. 准备数据库

确保数据库文件 `d:\ms\data\rss_news.db` 存在，或修改 `backend/database.py` 中的 `DB_PATH`。

## 快速开始

### 开发环境

**Windows:**
```bash
dev.bat
```

**Linux/Mac:**
```bash
./dev.sh
```

### 生产环境

**Windows:**
```bash
start.bat
```

**Linux/Mac:**
```bash
chmod +x start.sh
./start.sh
```

### Docker 部署

```bash
# 构建并启动
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

## 访问地址

启动成功后，可通过以下地址访问：

- **前端界面**: http://localhost:5173 (开发) / http://localhost:8000 (生产)
- **API 文档**: http://localhost:8000/docs
- **健康检查**: http://localhost:8000/health

## 开发指南

### 后端开发

```bash
cd backend

# 启动开发服务器（支持热重载）
uv run python run.py --reload

# 运行测试
uv run pytest
```

### 前端开发

```bash
cd frontend

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 代码检查
npm run lint
```

### API 开发

新增 API 接口时：

1. 在 `models.py` 中定义请求/响应模型
2. 在 `api.py` 中添加路由处理函数
3. 在 `database.py` 中实现数据访问逻辑
4. 更新 `API.md` 文档

### 前端组件开发

新增组件时：

1. 在 `frontend/src/components/` 创建组件
2. 在 `frontend/src/types/` 定义类型
3. 在 `frontend/src/services/` 添加 API 调用
4. 在 `frontend/src/hooks/` 封装业务逻辑

## 主要功能

### 1. 实体搜索

支持多种搜索方式：
- 名称模糊匹配
- 别名搜索
- 中英文搜索

### 2. 关系图谱

- 力导向图布局
- 节点点击交互
- 关系类型筛选
- 探索路径追踪

### 3. 智能对话

- 上下文感知
- 流式响应
- 实体切换
- 历史记录

### 4. 新闻追踪

- 时间范围筛选
- 角色分类
- 上下文展示

## 配置说明

### 环境变量

| 变量名 | 说明 | 默认值 | 必填 |
|--------|------|--------|------|
| MODELSCOPE_API_KEY | ModelScope API Key | - | 是 |
| BACKEND_HOST | 后端监听地址 | 0.0.0.0 | 否 |
| BACKEND_PORT | 后端监听端口 | 8000 | 否 |
| FRONTEND_PORT | 前端开发端口 | 5173 | 否 |
| DB_PATH | 数据库路径 | d:\ms\data\rss_news.db | 否 |
| LLM_MODEL | LLM 模型名称 | qwen2.5-72b-instruct | 否 |

## 常见问题

### 1. 数据库连接失败

检查 `DB_PATH` 配置是否正确，确保数据库文件存在。

### 2. API Key 无效

确认 `MODELSCOPE_API_KEY` 已正确配置，可在 ModelScope 控制台获取。

### 3. 前端无法连接后端

检查后端服务是否启动，确认 CORS 配置正确。

### 4. 图谱不显示

检查浏览器控制台错误，确认数据格式正确。

## 许可证

MIT License

## 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/amazing-feature`)
3. 提交更改 (`git commit -m 'Add amazing feature'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 创建 Pull Request
