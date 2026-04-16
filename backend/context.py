"""
关系图谱Agent对话上下文管理
管理当前实体、可见关系、对话历史等上下文信息
"""
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel

import database as db
from prompts import (
    build_entity_context,
    build_news_context,
    build_relations_context,
    build_system_prompt,
)


class EntityInfo(BaseModel):
    """实体信息模型"""
    entity_id: str
    primary_name: str
    entity_type: str
    attributes: dict[str, Any] = {}
    article_count: int = 0


class RelationInfo(BaseModel):
    """关系信息模型"""
    entity1_id: str
    entity2_id: str
    entity1_name: str
    entity2_name: str
    relation_type: str
    strength: float = 1.0
    latest_evidence: Optional[str] = None
    latest_claim_date: Optional[datetime] = None


class NewsInfo(BaseModel):
    """新闻信息模型"""
    article_id: int
    title: str
    content: Optional[str] = None
    summary: Optional[str] = None
    link: str
    published_at: Optional[datetime] = None
    source: Optional[str] = None
    mention_role: Optional[str] = None
    mention_context: Optional[str] = None


@dataclass
class ChatContext:
    """
    对话上下文管理类

    管理当前对话的所有上下文信息，包括：
    - 当前聚焦的实体
    - 可见的关系列表
    - 相关新闻
    - 对话历史
    """
    current_entity: Optional[EntityInfo] = None
    visible_relations: list[RelationInfo] = field(default_factory=list)
    related_news: list[NewsInfo] = field(default_factory=list)
    conversation_history: list[dict] = field(default_factory=list)
    max_history_length: int = 20
    max_news_count: int = 10

    def set_entity(self, entity_id: str) -> bool:
        """
        设置当前聚焦的实体

        Args:
            entity_id: 实体ID

        Returns:
            是否成功设置
        """
        entity_data = db.get_entity_by_id(entity_id)
        if entity_data is None:
            return False

        entity = entity_data.entity
        self.current_entity = EntityInfo(
            entity_id=entity.entity_id,
            primary_name=entity.primary_name,
            entity_type=entity.entity_type,
            attributes=entity.attributes or {},
            article_count=entity.article_count,
        )

        self._load_relations(entity_id)
        self._load_news(entity_id)

        return True

    def _load_relations(self, entity_id: str) -> None:
        """加载实体的关系数据"""
        relations = db.get_entity_relations(entity_id)
        self.visible_relations = [
            RelationInfo(
                entity1_id=rel.entity1_id,
                entity2_id=rel.entity2_id,
                entity1_name=rel.entity1_name,
                entity2_name=rel.entity2_name,
                relation_type=rel.relation_type,
                strength=rel.strength,
                latest_evidence=rel.latest_evidence,
                latest_claim_date=rel.latest_claim_date,
            )
            for rel in relations
        ]

    def _load_news(self, entity_id: str) -> None:
        """加载实体相关新闻"""
        news_list = db.get_entity_news(entity_id, days=30, limit=self.max_news_count)
        self.related_news = [
            NewsInfo(
                article_id=news.news.article_id,
                title=news.news.title,
                content=news.news.content,
                summary=news.news.summary,
                link=news.news.link,
                published_at=news.news.published_at,
                source=news.news.source,
                mention_role=news.mention_role,
                mention_context=news.mention_context,
            )
            for news in news_list
        ]

    def add_message(self, role: str, content: str) -> None:
        """
        添加消息到对话历史

        Args:
            role: 消息角色 (user/assistant/system)
            content: 消息内容
        """
        self.conversation_history.append({
            "role": role,
            "content": content,
            "timestamp": datetime.now().isoformat(),
        })

        if len(self.conversation_history) > self.max_history_length:
            self.conversation_history = self.conversation_history[-self.max_history_length:]

    def get_messages_for_llm(self) -> list[dict]:
        """
        获取用于LLM调用的消息列表

        Returns:
            格式化的消息列表
        """
        messages = []
        for msg in self.conversation_history:
            messages.append({
                "role": msg["role"],
                "content": msg["content"],
            })
        return messages

    def build_system_prompt(self) -> str:
        """
        构建系统提示词

        Returns:
            完整的系统提示词
        """
        entity_context = None
        relations_context = None
        news_context = None

        if self.current_entity:
            entity_context = build_entity_context(
                entity_id=self.current_entity.entity_id,
                entity_name=self.current_entity.primary_name,
                entity_type=self.current_entity.entity_type,
                attributes=self.current_entity.attributes,
                article_count=self.current_entity.article_count,
            )

        if self.visible_relations:
            relations_context = build_relations_context([
                {
                    "relation_type": rel.relation_type,
                    "entity1_name": rel.entity1_name,
                    "entity2_name": rel.entity2_name,
                    "strength": rel.strength,
                    "latest_evidence": rel.latest_evidence,
                    "latest_claim_date": rel.latest_claim_date.isoformat() if rel.latest_claim_date else None,
                }
                for rel in self.visible_relations
            ])

        if self.related_news:
            news_context = build_news_context([
                {
                    "title": news.title,
                    "published_at": news.published_at.isoformat() if news.published_at else None,
                    "summary": news.summary or news.content,
                    "link": news.link,
                    "mention_role": news.mention_role,
                }
                for news in self.related_news
            ])

        return build_system_prompt(
            entity_context=entity_context,
            relations_context=relations_context,
            news_context=news_context,
        )

    def clear(self) -> None:
        """清空上下文"""
        self.current_entity = None
        self.visible_relations = []
        self.related_news = []
        self.conversation_history = []

    def clear_history(self) -> None:
        """仅清空对话历史"""
        self.conversation_history = []

    def to_dict(self) -> dict:
        """转换为字典格式"""
        return {
            "current_entity": self.current_entity.model_dump() if self.current_entity else None,
            "visible_relations": [rel.model_dump() for rel in self.visible_relations],
            "related_news": [news.model_dump() for news in self.related_news],
            "conversation_history": self.conversation_history,
        }


class ContextManager:
    """
    上下文管理器

    管理多个会话的上下文，支持会话隔离
    """
    _contexts: dict[str, ChatContext] = {}

    @classmethod
    def get_context(cls, session_id: str) -> ChatContext:
        """
        获取或创建会话上下文

        Args:
            session_id: 会话ID

        Returns:
            会话上下文对象
        """
        if session_id not in cls._contexts:
            cls._contexts[session_id] = ChatContext()
        return cls._contexts[session_id]

    @classmethod
    def remove_context(cls, session_id: str) -> None:
        """
        移除会话上下文

        Args:
            session_id: 会话ID
        """
        if session_id in cls._contexts:
            del cls._contexts[session_id]

    @classmethod
    def clear_all(cls) -> None:
        """清空所有会话上下文"""
        cls._contexts.clear()
