"""
关系图谱Agent数据库访问层
提供数据库连接池管理和查询函数
"""
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional

from models import (
    Entity,
    EntityName,
    EntityNewsResult,
    EntitySearchResult,
    EntityWithRelations,
    News,
    RelationDetail,
)

DB_PATH = Path(r"d:\ms\newdata\rss_news.db")


class DatabaseError(Exception):
    """数据库操作异常"""
    pass


class DatabaseConnection:
    """数据库连接管理器，使用连接池模式"""

    _instance: Optional["DatabaseConnection"] = None
    _connection: Optional[sqlite3.Connection] = None

    def __new__(cls) -> "DatabaseConnection":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def get_connection(self) -> sqlite3.Connection:
        """获取数据库连接"""
        if self._connection is None:
            try:
                self._connection = sqlite3.connect(
                    str(DB_PATH),
                    check_same_thread=False,
                )
                self._connection.row_factory = sqlite3.Row
            except sqlite3.Error as e:
                raise DatabaseError(f"数据库连接失败: {e}") from e
        return self._connection

    def close(self) -> None:
        """关闭数据库连接"""
        if self._connection:
            self._connection.close()
            self._connection = None

    @contextmanager
    def cursor(self):
        """上下文管理器，自动处理游标"""
        conn = self.get_connection()
        cursor = conn.cursor()
        try:
            yield cursor
        except sqlite3.Error as e:
            conn.rollback()
            raise DatabaseError(f"数据库操作失败: {e}") from e
        finally:
            cursor.close()


db = DatabaseConnection()


def _row_to_entity(row: sqlite3.Row) -> Entity:
    """将数据库行转换为Entity对象"""
    return Entity(
        entity_id=row["id"],
        primary_name=row["primary_name"],
        entity_type=row["entity_type"],
        attributes=_parse_json(row["attributes"]) if row["attributes"] else {},
        first_seen=_parse_datetime(row["first_seen"]),
        last_seen=_parse_datetime(row["last_seen"]),
        article_count=row["article_count"] or 0,
    )


def _row_to_news(row: sqlite3.Row) -> News:
    """将数据库行转换为News对象"""
    return News(
        article_id=row["id"],
        title=row["title"],
        content=row["content"],
        summary=row["summary"],
        link=row["link"],
        published_at=_parse_datetime(row["published_at"]),
        source=row["category"],
        categories=row["category"],
        keywords=row["keywords"],
    )


def _parse_json(value: Optional[str]) -> dict:
    """解析JSON字符串"""
    import json

    if not value:
        return {}
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return {}


def _parse_datetime(value: Optional[str]) -> Optional[datetime]:
    """解析日期时间字符串"""
    if not value:
        return None
    formats = [
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%dT%H:%M:%SZ",
        "%Y-%m-%d",
    ]
    for fmt in formats:
        try:
            return datetime.strptime(value, fmt)
        except ValueError:
            continue
    return None


def search_entities(name: str, limit: int = 20) -> list[EntitySearchResult]:
    """
    搜索实体，支持中英文和别名搜索

    Args:
        name: 搜索关键词
        limit: 返回结果数量限制

    Returns:
        匹配的实体列表，包含匹配的名称信息
    """
    search_pattern = f"%{name}%"

    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT DISTINCT
                e.id,
                e.primary_name,
                e.entity_type,
                e.attributes,
                e.first_seen,
                e.last_seen,
                e.article_count,
                en.name as matched_name,
                en.name_type
            FROM entities e
            JOIN entity_names en ON e.id = en.entity_id
            WHERE en.name LIKE ?
            ORDER BY e.article_count DESC, en.confidence DESC
            LIMIT ?
            """,
            (search_pattern, limit),
        )
        rows = cursor.fetchall()

    results = []
    for row in rows:
        entity = _row_to_entity(row)
        results.append(
            EntitySearchResult(
                entity=entity,
                matched_name=row["matched_name"],
                name_type=row["name_type"],
            )
        )
    return results


def get_entity_by_id(entity_id: str) -> Optional[EntityWithRelations]:
    """
    根据ID获取实体详情，包含名称变体和关系

    Args:
        entity_id: 实体ID

    Returns:
        实体详情，包含名称列表和关系列表
    """
    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT * FROM entities WHERE id = ?
            """,
            (entity_id,),
        )
        row = cursor.fetchone()
        if not row:
            return None
        entity = _row_to_entity(row)

        cursor.execute(
            """
            SELECT * FROM entity_names WHERE entity_id = ?
            ORDER BY
                CASE name_type
                    WHEN 'primary' THEN 1
                    WHEN 'translation' THEN 2
                    WHEN 'alias' THEN 3
                    ELSE 4
                END,
                confidence DESC
            """,
            (entity_id,),
        )
        names = [
            EntityName(
                entity_id=row["entity_id"],
                name=row["name"],
                name_type=row["name_type"],
                language=row["language"],
                confidence=row["confidence"] or 1.0,
                source=row["source"],
            )
            for row in cursor.fetchall()
        ]

        relations = get_entity_relations(entity_id)

    return EntityWithRelations(entity=entity, names=names, relations=relations)


def get_entity_relations(entity_id: str) -> list[RelationDetail]:
    """
    获取实体的所有直接关系

    Args:
        entity_id: 实体ID

    Returns:
        关系列表，包含对方实体名称
    """
    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT
                r.source_entity_id,
                r.target_entity_id,
                r.relation_type,
                r.confidence,
                r.claim_date,
                r.evidence,
                e1.primary_name as source_name,
                e2.primary_name as target_name
            FROM entity_relations r
            LEFT JOIN entities e1 ON r.source_entity_id = e1.id
            LEFT JOIN entities e2 ON r.target_entity_id = e2.id
            WHERE r.source_entity_id = ? OR r.target_entity_id = ?
            ORDER BY r.confidence DESC, r.claim_date DESC
            """,
            (entity_id, entity_id),
        )
        rows = cursor.fetchall()

    results = []
    for row in rows:
        is_source = row["source_entity_id"] == entity_id
        other_id = row["target_entity_id"] if is_source else row["source_entity_id"]
        other_name = row["target_name"] if is_source else row["source_name"]

        results.append(
            RelationDetail(
                entity1_id=row["source_entity_id"],
                entity2_id=row["target_entity_id"],
                relation_type=row["relation_type"],
                strength=row["confidence"] or 1.0,
                evidence_count=1,
                latest_claim_date=_parse_datetime(row["claim_date"]),
                latest_evidence=row["evidence"],
                entity1_name=row["source_name"] or row["source_entity_id"],
                entity2_name=row["target_name"] or row["target_entity_id"],
            )
        )
    return results


def get_relation_details(
    entity1_id: str, entity2_id: str
) -> list[dict]:
    """
    获取两个实体间的详细关系信息

    Args:
        entity1_id: 实体1 ID
        entity2_id: 实体2 ID

    Returns:
        关系详情列表，包含所有证据和时间线
    """
    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT
                r.*,
                a.title as article_title,
                a.link as article_link,
                a.published_at as article_published_at
            FROM entity_relations r
            LEFT JOIN articles a ON r.article_id = a.id
            WHERE (r.source_entity_id = ? AND r.target_entity_id = ?)
               OR (r.source_entity_id = ? AND r.target_entity_id = ?)
            ORDER BY r.claim_date DESC
            """,
            (entity1_id, entity2_id, entity2_id, entity1_id),
        )
        rows = cursor.fetchall()

    return [
        {
            "relation_type": row["relation_type"],
            "strength": row["confidence"] or 1.0,
            "evidence": row["evidence"],
            "claim_date": row["claim_date"],
            "article_title": row["article_title"],
            "article_link": row["article_link"],
            "article_published_at": row["article_published_at"],
        }
        for row in rows
    ]


def get_entity_news(
    entity_id: str, days: int = 30, limit: int = 50
) -> list[EntityNewsResult]:
    """
    获取实体相关新闻

    Args:
        entity_id: 实体ID
        days: 查询最近N天的新闻
        limit: 返回结果数量限制

    Returns:
        新闻列表，包含提及角色和上下文
    """
    cutoff_date = (datetime.now() - timedelta(days=days)).strftime(
        "%Y-%m-%d %H:%M:%S"
    )

    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT
                a.*,
                em.role as mention_role,
                em.context as mention_context
            FROM articles a
            JOIN entity_mentions em ON a.id = em.article_id
            WHERE em.entity_id = ?
              AND a.published_at >= ?
            ORDER BY a.published_at DESC
            LIMIT ?
            """,
            (entity_id, cutoff_date, limit),
        )
        rows = cursor.fetchall()

    return [
        EntityNewsResult(
            news=_row_to_news(row),
            mention_role=row["mention_role"],
            mention_context=row["mention_context"],
        )
        for row in rows
    ]


def get_all_entity_types() -> list[str]:
    """获取所有实体类型"""
    with db.cursor() as cursor:
        cursor.execute(
            "SELECT DISTINCT entity_type FROM entities ORDER BY entity_type"
        )
        return [row["entity_type"] for row in cursor.fetchall()]


def get_all_relation_types() -> list[str]:
    """获取所有关系类型"""
    with db.cursor() as cursor:
        cursor.execute(
            "SELECT DISTINCT relation_type FROM entity_relations ORDER BY relation_type"
        )
        return [row["relation_type"] for row in cursor.fetchall()]


def get_statistics() -> dict:
    """获取数据库统计信息"""
    with db.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) as count FROM entities")
        entity_count = cursor.fetchone()["count"]

        cursor.execute("SELECT COUNT(*) as count FROM entity_relations")
        relation_count = cursor.fetchone()["count"]

        cursor.execute("SELECT COUNT(*) as count FROM articles")
        article_count = cursor.fetchone()["count"]

        cursor.execute("SELECT COUNT(*) as count FROM entity_mentions")
        mention_count = cursor.fetchone()["count"]

    return {
        "entity_count": entity_count,
        "relation_count": relation_count,
        "article_count": article_count,
        "mention_count": mention_count,
    }


def get_popular_entities(limit: int = 20) -> list[EntitySearchResult]:
    """
    获取热门实体（按文章数量排序）

    Args:
        limit: 返回结果数量限制

    Returns:
        热门实体列表
    """
    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT
                e.id,
                e.primary_name,
                e.entity_type,
                e.attributes,
                e.first_seen,
                e.last_seen,
                e.article_count,
                e.primary_name as matched_name,
                'primary' as name_type
            FROM entities e
            ORDER BY e.article_count DESC
            LIMIT ?
            """,
            (limit,),
        )
        rows = cursor.fetchall()

    results = []
    for row in rows:
        entity = _row_to_entity(row)
        results.append(
            EntitySearchResult(
                entity=entity,
                matched_name=row["matched_name"],
                name_type=row["name_type"],
            )
        )
    return results


def get_all_relations(limit: int = 50) -> list[RelationDetail]:
    """
    获取所有关系

    Args:
        limit: 返回结果数量限制

    Returns:
        关系列表
    """
    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT
                r.source_entity_id,
                r.target_entity_id,
                r.relation_type,
                r.confidence,
                r.claim_date,
                r.evidence,
                e1.primary_name as source_name,
                e2.primary_name as target_name
            FROM entity_relations r
            LEFT JOIN entities e1 ON r.source_entity_id = e1.id
            LEFT JOIN entities e2 ON r.target_entity_id = e2.id
            ORDER BY r.confidence DESC
            LIMIT ?
            """,
            (limit,),
        )
        rows = cursor.fetchall()

    return [
        RelationDetail(
            entity1_id=row["source_entity_id"],
            entity2_id=row["target_entity_id"],
            relation_type=row["relation_type"],
            strength=row["confidence"] or 1.0,
            evidence_count=1,
            latest_claim_date=_parse_datetime(row["claim_date"]),
            latest_evidence=row["evidence"],
            entity1_name=row["source_name"] or row["source_entity_id"],
            entity2_name=row["target_name"] or row["target_entity_id"],
        )
        for row in rows
    ]
