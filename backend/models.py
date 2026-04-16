"""
关系图谱Agent数据模型定义
使用Pydantic定义数据传输对象
"""
from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field


class Entity(BaseModel):
    """实体模型"""
    entity_id: str = Field(..., description="实体ID，格式为'类型:标准化名称'")
    primary_name: str = Field(..., description="主名称/标准名称")
    entity_type: str = Field(..., description="实体类型：person/organization/country/location/event")
    attributes: dict[str, Any] = Field(default_factory=dict, description="实体属性JSON")
    first_seen: Optional[datetime] = Field(None, description="首次出现时间")
    last_seen: Optional[datetime] = Field(None, description="最后出现时间")
    article_count: int = Field(default=0, description="关联文章数量")

    class Config:
        from_attributes = True


class EntityName(BaseModel):
    """实体名称变体模型"""
    entity_id: str = Field(..., description="关联的实体ID")
    name: str = Field(..., description="名称变体")
    name_type: str = Field(..., description="名称类型：primary/alias/translation")
    language: Optional[str] = Field(None, description="语言代码：en/zh等")
    confidence: float = Field(default=1.0, description="置信度")
    source: Optional[str] = Field(None, description="来源")


class Relation(BaseModel):
    """关系模型"""
    entity1_id: str = Field(..., description="实体1 ID")
    entity2_id: str = Field(..., description="实体2 ID")
    relation_type: str = Field(..., description="关系类型")
    strength: float = Field(default=1.0, description="关系强度")
    evidence_count: int = Field(default=1, description="证据数量")
    latest_claim_date: Optional[datetime] = Field(None, description="最新声明日期")
    latest_evidence: Optional[str] = Field(None, description="最新证据片段")

    class Config:
        from_attributes = True


class RelationDetail(Relation):
    """关系详情模型，包含实体名称"""
    entity1_name: str = Field(..., description="实体1名称")
    entity2_name: str = Field(..., description="实体2名称")


class News(BaseModel):
    """新闻模型"""
    article_id: int = Field(..., description="文章ID")
    title: str = Field(..., description="文章标题")
    content: Optional[str] = Field(None, description="文章内容")
    summary: Optional[str] = Field(None, description="文章摘要")
    link: str = Field(..., description="文章链接")
    published_at: Optional[datetime] = Field(None, description="发布时间")
    source: Optional[str] = Field(None, description="来源")
    categories: Optional[str] = Field(None, description="分类")
    keywords: Optional[str] = Field(None, description="关键词")

    class Config:
        from_attributes = True


class EntityMention(BaseModel):
    """实体提及模型"""
    entity_id: str = Field(..., description="实体ID")
    article_id: int = Field(..., description="文章ID")
    role: str = Field(..., description="角色：primary/secondary/mentioned")
    context: Optional[str] = Field(None, description="上下文片段")


class EntitySearchResult(BaseModel):
    """实体搜索结果"""
    entity: Entity
    matched_name: str = Field(..., description="匹配到的名称")
    name_type: str = Field(..., description="匹配名称类型")


class EntityWithRelations(BaseModel):
    """带关系的实体详情"""
    entity: Entity
    names: list[EntityName] = Field(default_factory=list, description="名称变体列表")
    relations: list[RelationDetail] = Field(default_factory=list, description="关系列表")


class EntityNewsResult(BaseModel):
    """实体相关新闻结果"""
    news: News
    mention_role: str = Field(..., description="实体在文章中的角色")
    mention_context: Optional[str] = Field(None, description="提及上下文")
