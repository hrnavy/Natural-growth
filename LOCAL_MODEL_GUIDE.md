# 本地LMStudio模型使用指南

## 配置说明

本项目已配置为使用本地LMStudio模型，无需联网即可使用AI对话功能。

### 当前配置

- **模型**: `lmstudio-community/Qwen3.5-9B-GGUF-no-thinking`
- **服务地址**: `http://127.0.0.1:1234/v1`
- **API Key**: `lm-studio`（本地模型可使用任意值）

## 使用步骤

### 1. 启动LMStudio

1. 打开LMStudio应用
2. 加载模型 `Qwen3.5-9B-GGUF-no-thinking`
3. 启动本地服务器（默认端口1234）

### 2. 启动关系图谱Agent

#### Windows:
```bash
# 开发模式
dev.bat

# 或手动启动
# 后端
cd d:\ms\relation-graph-agent\backend
d:\ms\relation-graph-agent\.venv\Scripts\uvicorn.exe api:app --host 0.0.0.0 --port 8000 --reload

# 前端（新终端）
cd d:\ms\relation-graph-agent\frontend
npm run dev
```

#### Linux/Mac:
```bash
./start.sh
```

### 3. 访问应用

- **前端界面**: http://localhost:3000
- **后端API**: http://localhost:8000
- **API文档**: http://localhost:8000/docs

## 验证配置

运行验证脚本：

```bash
cd d:\ms\relation-graph-agent\backend
d:\ms\relation-graph-agent\.venv\Scripts\python.exe verify_config.py
```

## 环境变量配置

配置文件位于 `.env`，关键配置项：

```env
# LLM 服务类型
LLM_SERVICE=openai

# API Key（本地模型可使用任意值）
LLM_API_KEY=lm-studio

# 模型名称
LLM_MODEL=lmstudio-community/Qwen3.5-9B-GGUF-no-thinking

# API 基础 URL
LLM_BASE_URL=http://127.0.0.1:1234/v1
```

## 切换到其他本地模型

如果你想使用其他本地模型（如Ollama）：

### Ollama配置示例：

```env
LLM_SERVICE=openai
LLM_API_KEY=ollama
LLM_MODEL=qwen2.5:7b
LLM_BASE_URL=http://127.0.0.1:11434/v1
```

### 其他OpenAI兼容服务：

只需修改 `LLM_BASE_URL` 和 `LLM_MODEL` 即可。

## 故障排除

### 问题1: 连接失败

**症状**: 对话功能无法使用，提示连接错误

**解决方案**:
1. 确认LMStudio正在运行
2. 确认模型已加载
3. 检查服务地址是否正确（默认 http://127.0.0.1:1234）
4. 尝试在浏览器访问 http://127.0.0.1:1234/v1/models 验证服务

### 问题2: 模型响应慢

**原因**: 本地模型性能取决于硬件配置

**解决方案**:
- 使用更小的模型（如Qwen2.5-3B）
- 确保有足够的GPU/CPU资源
- 关闭其他占用资源的应用

### 问题3: 响应质量不佳

**解决方案**:
- 调整温度参数（`.env` 中的 `LLM_TEMPERATURE`）
- 尝试不同的模型
- 使用更大的模型（如Qwen2.5-14B）

## 性能优化建议

1. **GPU加速**: 确保LMStudio使用GPU推理
2. **内存优化**: 根据可用内存选择合适的模型大小
3. **并发限制**: 本地模型建议限制并发用户数（1-2个）

## 测试对话功能

访问前端界面后：

1. 搜索一个实体（如"特朗普"）
2. 点击实体查看关系图谱
3. 在右侧对话框输入问题
4. AI将基于本地模型回答

## 技术细节

- **API兼容**: OpenAI API格式
- **流式响应**: 支持
- **上下文管理**: 自动维护对话历史
- **实体感知**: AI能识别当前实体并提供相关分析

## 需要帮助？

如果遇到问题，请检查：

1. LMStudio是否正常运行
2. 后端服务是否启动（http://localhost:8000/health）
3. 前端是否正常访问（http://localhost:3000）
4. 环境变量配置是否正确

---

**提示**: 本地模型的优势是隐私保护和无需联网，但性能可能不如云端大模型。根据你的需求选择合适的模型大小。
