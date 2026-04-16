"""
关系图谱Agent RESTful API服务
提供实体查询、关系查询、新闻查询、LLM对话等接口
"""
import json
import os
import uuid
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import database as db
from chat_agent import AgentManager
from context import ContextManager


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    api_key = os.environ.get("LLM_API_KEY", os.environ.get("MODELSCOPE_API_KEY", "lm-studio"))
    model = os.environ.get("LLM_MODEL", "lmstudio-community/Qwen3.5-9B-GGUF-no-thinking")
    base_url = os.environ.get("LLM_BASE_URL", "http://127.0.0.1:1234/v1")
    
    AgentManager.configure(api_key=api_key, model=model, base_url=base_url)
    yield
    db.db.close()
    AgentManager.clear_all()
    ContextManager.clear_all()


app = FastAPI(
    title="关系图谱Agent API",
    description="提供实体关系图谱查询服务，支持实体搜索、关系查询、新闻检索等功能",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ErrorResponse(BaseModel):
    """错误响应模型"""
    error: str = Field(..., description="错误类型")
    message: str = Field(..., description="错误详情")
    detail: Optional[str] = Field(None, description="额外信息")


class StatisticsResponse(BaseModel):
    """统计信息响应模型"""
    entity_count: int = Field(..., description="实体总数")
    relation_count: int = Field(..., description="关系总数")
    article_count: int = Field(..., description="文章总数")
    mention_count: int = Field(..., description="提及总数")


class TypesResponse(BaseModel):
    """类型列表响应模型"""
    entity_types: list[str] = Field(..., description="实体类型列表")
    relation_types: list[str] = Field(..., description="关系类型列表")


@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc: HTTPException):
    """HTTP异常处理器"""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": f"HTTP_{exc.status_code}",
            "message": exc.detail,
        },
    )


@app.exception_handler(db.DatabaseError)
async def database_exception_handler(request, exc: db.DatabaseError):
    """数据库异常处理器"""
    return JSONResponse(
        status_code=500,
        content={
            "error": "DATABASE_ERROR",
            "message": "数据库操作失败",
            "detail": str(exc),
        },
    )


@app.exception_handler(Exception)
async def general_exception_handler(request, exc: Exception):
    """通用异常处理器"""
    return JSONResponse(
        status_code=500,
        content={
            "error": "INTERNAL_ERROR",
            "message": "服务器内部错误",
            "detail": str(exc),
        },
    )


@app.get(
    "/api/entities",
    response_model=list[db.EntitySearchResult],
    summary="搜索实体",
    description="根据名称搜索实体，支持中英文和别名模糊匹配",
    responses={
        200: {"description": "搜索成功，返回匹配的实体列表"},
        400: {"model": ErrorResponse, "description": "请求参数错误"},
    },
)
async def search_entities(
    name: str = Query(default="", description="搜索关键词，支持中英文和别名"),
    limit: int = Query(default=20, ge=1, le=100, description="返回结果数量限制"),
):
    """
    搜索实体接口
    
    - **name**: 搜索关键词，支持中英文和别名模糊匹配（可选，为空时返回热门实体）
    - **limit**: 返回结果数量限制，默认20条，最大100条
    
    返回结果按文章数量和匹配置信度排序
    """
    if not name or not name.strip():
        results = db.get_popular_entities(limit)
    else:
        results = db.search_entities(name, limit)
    return results


@app.get(
    "/api/entities/{entity_id}",
    summary="获取实体详情",
    description="根据实体ID获取详细信息，包括名称变体和关系列表",
    responses={
        200: {"description": "获取成功"},
        404: {"model": ErrorResponse, "description": "实体不存在"},
    },
)
async def get_entity(entity_id: str):
    """
    获取实体详情接口
    
    - **entity_id**: 实体ID，格式为'类型:标准化名称'
    
    返回实体详情，包含：
    - 基本信息（名称、类型、属性等）
    - 名称变体列表（别名、翻译等）
    - 关系列表
    """
    result = db.get_entity_by_id(entity_id)
    if result is None:
        raise HTTPException(status_code=404, detail=f"实体不存在: {entity_id}")
    return {"success": True, "data": result.model_dump(mode='json')}


@app.get(
    "/api/entities/{entity_id}/relations",
    response_model=list[db.RelationDetail],
    summary="获取实体关系",
    description="获取指定实体的所有直接关系",
    responses={
        200: {"description": "获取成功"},
        404: {"model": ErrorResponse, "description": "实体不存在"},
    },
)
async def get_entity_relations(entity_id: str):
    """
    获取实体关系接口
    
    - **entity_id**: 实体ID
    
    返回该实体的所有直接关系，包括：
    - 关系类型（合作、竞争、隶属等）
    - 关系强度（置信度）
    - 对方实体信息
    - 最新证据和声明日期
    """
    entity = db.get_entity_by_id(entity_id)
    if entity is None:
        raise HTTPException(status_code=404, detail=f"实体不存在: {entity_id}")
    
    relations = db.get_entity_relations(entity_id)
    return relations


@app.get(
    "/api/relations",
    summary="获取关系列表",
    description="获取关系列表，可指定两个实体查询详细关系",
    responses={
        200: {"description": "获取成功"},
        400: {"model": ErrorResponse, "description": "请求参数错误"},
    },
)
async def get_relations(
    entity1: str = Query(default=None, description="实体1 ID（可选）"),
    entity2: str = Query(default=None, description="实体2 ID（可选）"),
    limit: int = Query(default=50, ge=1, le=200, description="返回结果数量限制"),
):
    """
    获取关系列表接口
    
    - **entity1**: 实体1 ID（可选）
    - **entity2**: 实体2 ID（可选）
    - **limit**: 返回结果数量限制
    
    如果提供两个实体ID，返回它们之间的详细关系
    否则返回所有关系列表
    """
    if entity1 and entity2:
        details = db.get_relation_details(entity1, entity2)
        return details
    else:
        return db.get_all_relations(limit)


@app.get(
    "/api/news",
    response_model=list[db.EntityNewsResult],
    summary="获取实体相关新闻",
    description="获取指定实体相关的新闻文章",
    responses={
        200: {"description": "获取成功"},
        400: {"model": ErrorResponse, "description": "请求参数错误"},
    },
)
async def get_entity_news(
    entity_id: str = Query(..., description="实体ID"),
    days: int = Query(default=30, ge=1, le=365, description="查询最近N天的新闻"),
    limit: int = Query(default=50, ge=1, le=200, description="返回结果数量限制"),
):
    """
    获取实体相关新闻接口
    
    - **entity_id**: 实体ID
    - **days**: 查询最近N天的新闻，默认30天
    - **limit**: 返回结果数量限制，默认50条
    
    返回新闻列表，按时间倒序排列，包含：
    - 新闻标题、内容、链接
    - 发布时间、来源
    - 实体在文章中的角色
    - 提及上下文
    """
    news = db.get_entity_news(entity_id, days, limit)
    return news


@app.get(
    "/api/statistics",
    response_model=StatisticsResponse,
    summary="获取数据库统计信息",
    description="获取实体、关系、文章等统计数据",
)
async def get_statistics():
    """
    获取统计信息接口
    
    返回数据库统计信息：
    - 实体总数
    - 关系总数
    - 文章总数
    - 提及总数
    """
    stats = db.get_statistics()
    return stats


@app.get(
    "/api/types",
    response_model=TypesResponse,
    summary="获取所有类型",
    description="获取所有实体类型和关系类型列表",
)
async def get_types():
    """
    获取类型列表接口
    
    返回：
    - 所有实体类型（person/organization/country等）
    - 所有关系类型（合作/竞争/隶属等）
    """
    entity_types = db.get_all_entity_types()
    relation_types = db.get_all_relation_types()
    return TypesResponse(
        entity_types=entity_types,
        relation_types=relation_types,
    )


@app.get(
    "/api",
    summary="API根路径",
    description="返回API基本信息",
)
async def root():
    """API根路径，返回基本信息"""
    return {
        "name": "关系图谱Agent API",
        "version": "1.0.0",
        "docs": "/docs",
        "openapi": "/openapi.json",
    }


@app.get(
    "/api/health",
    summary="健康检查",
    description="检查API服务状态",
)
async def health_check():
    """健康检查接口"""
    try:
        stats = db.get_statistics()
        return {
            "status": "healthy",
            "database": "connected",
            "entity_count": stats["entity_count"],
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "database": "disconnected",
                "error": str(e),
            },
        )


class QueryRequest(BaseModel):
    """自然语言查询请求"""
    query: str = Field(..., description="自然语言查询")


@app.post(
    "/api/query",
    summary="自然语言查询",
    description="使用自然语言查询图谱数据",
)
async def query_natural_language(request: QueryRequest):
    """
    自然语言查询接口
    
    - **query**: 自然语言查询字符串
    
    返回图谱数据，包含节点和边
    """
    query = request.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="查询内容不能为空")
    
    results = db.search_entities(query, limit=10)
    
    nodes = []
    edges = []
    node_ids = set()
    
    for result in results:
        entity = result.entity
        if entity.entity_id not in node_ids:
            node_ids.add(entity.entity_id)
            nodes.append({
                "id": entity.entity_id,
                "name": entity.primary_name,
                "category": 0,
                "entityType": entity.entity_type,
                "symbolSize": min(50, max(20, entity.article_count * 2)),
            })
    
    for entity_id in node_ids:
        relations = db.get_entity_relations(entity_id)
        for rel in relations:
            target_id = rel.entity2_id if rel.entity1_id == entity_id else rel.entity1_id
            if target_id in node_ids:
                edge_key = f"{min(entity_id, target_id)}-{max(entity_id, target_id)}"
                if edge_key not in [e.get("key") for e in edges]:
                    edges.append({
                        "source": entity_id,
                        "target": target_id,
                        "value": rel.strength,
                        "relationType": rel.relation_type,
                        "key": edge_key,
                    })
    
    return {"success": True, "data": {"nodes": nodes, "edges": edges}}


class ChatMessage(BaseModel):
    """聊天消息模型"""
    type: str = Field(..., description="消息类型: message/set_entity/clear")
    content: Optional[str] = Field(None, description="消息内容")
    entity_id: Optional[str] = Field(None, description="实体ID（set_entity时使用）")


class ChatResponse(BaseModel):
    """聊天响应模型"""
    type: str = Field(..., description="响应类型: text/error/done/context_update")
    content: Optional[str] = Field(None, description="响应内容")
    entity: Optional[dict] = Field(None, description="当前实体信息")


@app.websocket("/api/chat")
async def websocket_chat(websocket: WebSocket):
    """
    WebSocket对话接口

    支持的消息类型：
    - message: 发送聊天消息
    - set_entity: 设置当前实体上下文
    - clear: 清空对话历史

    响应类型：
    - text: 流式文本片段
    - error: 错误信息
    - done: 消息完成
    - context_update: 上下文更新通知
    """
    print("[WebSocket] New connection request received")
    await websocket.accept()
    print("[WebSocket] Connection accepted")

    session_id = str(uuid.uuid4())
    context = ContextManager.get_context(session_id)
    print(f"[WebSocket] Session created: {session_id}")

    try:
        agent = AgentManager.get_agent(session_id)
    except ValueError as e:
        await websocket.send_json(ChatResponse(type="error", content=str(e)).model_dump())
        await websocket.close()
        return

    try:
        while True:
            data = await websocket.receive_text()
            try:
                message = ChatMessage(**json.loads(data))
                print(f"[WebSocket] Received message: type={message.type}, entity_id={message.entity_id}, content={message.content[:50] if message.content else None}")
            except json.JSONDecodeError:
                await websocket.send_json(
                    ChatResponse(type="error", content="无效的JSON格式").model_dump()
                )
                continue

            if message.type == "message":
                if not message.content:
                    await websocket.send_json(
                        ChatResponse(type="error", content="消息内容不能为空").model_dump()
                    )
                    continue

                try:
                    print(f"[WebSocket] Processing message, current_entity: {context.current_entity.primary_name if context.current_entity else None}")
                    async for chunk in agent.chat(message.content, context, stream=True):
                        await websocket.send_json(
                            ChatResponse(type="text", content=chunk).model_dump()
                        )
                    await websocket.send_json(ChatResponse(type="done").model_dump())
                except Exception as e:
                    print(f"[WebSocket] Error: {e}")
                    await websocket.send_json(
                        ChatResponse(type="error", content=f"对话错误: {str(e)}").model_dump()
                    )

            elif message.type == "set_entity":
                if not message.entity_id:
                    await websocket.send_json(
                        ChatResponse(type="error", content="实体ID不能为空").model_dump()
                    )
                    continue

                print(f"[WebSocket] Setting entity: {message.entity_id}")
                success = context.set_entity(message.entity_id)
                print(f"[WebSocket] Set entity result: {success}, current_entity: {context.current_entity.primary_name if context.current_entity else None}")
                if success:
                    entity_info = context.current_entity
                    await websocket.send_json(
                        ChatResponse(
                            type="context_update",
                            content=f"已切换到实体: {entity_info.primary_name}",
                            entity=entity_info.model_dump() if entity_info else None,
                        ).model_dump()
                    )
                else:
                    await websocket.send_json(
                        ChatResponse(type="error", content=f"实体不存在: {message.entity_id}").model_dump()
                    )

            elif message.type == "clear":
                context.clear_history()
                await websocket.send_json(
                    ChatResponse(type="context_update", content="对话历史已清空").model_dump()
                )

            elif message.type == "clear_all":
                context.clear()
                await websocket.send_json(
                    ChatResponse(type="context_update", content="上下文已完全清空").model_dump()
                )

            else:
                await websocket.send_json(
                    ChatResponse(type="error", content=f"未知的消息类型: {message.type}").model_dump()
                )

    except WebSocketDisconnect:
        pass
    finally:
        ContextManager.remove_context(session_id)
        AgentManager.remove_agent(session_id)


@app.post(
    "/api/chat/configure",
    summary="配置API Key",
    description="配置LLM服务的API Key",
)
async def configure_api_key(api_key: str = Query(..., description="ModelScope API Key")):
    """
    配置API Key接口

    - **api_key**: ModelScope API Key
    """
    AgentManager.configure(api_key=api_key)
    return {"status": "configured", "message": "API Key已配置"}


@app.get(
    "/api/chat/context/{session_id}",
    summary="获取会话上下文",
    description="获取指定会话的上下文信息",
)
async def get_session_context(session_id: str):
    """
    获取会话上下文接口

    - **session_id**: 会话ID

    返回会话的上下文信息，包括当前实体、关系、新闻等
    """
    context = ContextManager.get_context(session_id)
    return context.to_dict()
