"""
关系图谱Agent对话提示词模板
提供不同场景的系统提示词和上下文模板
"""
from typing import Optional


SYSTEM_PROMPT_BASE = """你是一个专业的关系图谱分析助手，帮助用户分析实体之间的关系、查询相关新闻、理解复杂的社会网络。

你的核心能力：
1. **实体分析**：分析实体（人物、组织、国家等）的基本信息和属性
2. **关系解读**：解读实体之间的各种关系（合作、竞争、隶属、投资等）
3. **新闻追踪**：追踪实体相关的最新新闻动态
4. **深度洞察**：基于关系图谱提供深度分析和洞察

回答原则：
- 基于提供的事实数据进行分析，避免主观臆断
- 引用具体的新闻来源和证据
- 清晰区分事实和推论
- 使用简洁专业的语言
"""


def build_entity_context(
    entity_id: str,
    entity_name: str,
    entity_type: str,
    attributes: dict,
    article_count: int,
) -> str:
    """构建实体基本信息上下文"""
    context = f"""## 当前实体信息

**实体名称**: {entity_name}
**实体ID**: {entity_id}
**实体类型**: {entity_type}
**关联文章数**: {article_count}
"""
    if attributes:
        context += "**属性信息**:\n"
        for key, value in attributes.items():
            context += f"- {key}: {value}\n"
    return context


def build_relations_context(relations: list[dict]) -> str:
    """构建关系上下文"""
    if not relations:
        return "## 可见关系\n\n当前实体暂无已知关系记录。\n"

    context = "## 可见关系\n\n"
    for rel in relations:
        relation_type = rel.get("relation_type", "未知")
        entity1_name = rel.get("entity1_name", "")
        entity2_name = rel.get("entity2_name", "")
        strength = rel.get("strength", 1.0)
        evidence = rel.get("latest_evidence", "")
        claim_date = rel.get("latest_claim_date", "")

        context += f"### {entity1_name} → {entity2_name}\n"
        context += f"- **关系类型**: {relation_type}\n"
        context += f"- **关系强度**: {strength:.2f}\n"
        if claim_date:
            context += f"- **最新证据日期**: {claim_date}\n"
        if evidence:
            evidence_preview = evidence[:200] + "..." if len(evidence) > 200 else evidence
            context += f"- **证据摘要**: {evidence_preview}\n"
        context += "\n"

    return context


def build_news_context(news_list: list[dict], max_items: int = 5) -> str:
    """构建新闻上下文"""
    if not news_list:
        return "## 相关新闻\n\n暂无相关新闻记录。\n"

    context = "## 相关新闻\n\n"
    for i, news in enumerate(news_list[:max_items]):
        title = news.get("title", "无标题")
        published_at = news.get("published_at", "")
        summary = news.get("summary", "") or news.get("content", "")
        link = news.get("link", "")
        mention_role = news.get("mention_role", "")

        context += f"### {i + 1}. {title}\n"
        if published_at:
            context += f"**发布时间**: {published_at}\n"
        if mention_role:
            context += f"**实体角色**: {mention_role}\n"
        if summary:
            summary_preview = summary[:300] + "..." if len(summary) > 300 else summary
            context += f"**内容摘要**: {summary_preview}\n"
        if link:
            context += f"**原文链接**: {link}\n"
        context += "\n"

    if len(news_list) > max_items:
        context += f"_还有 {len(news_list) - max_items} 条相关新闻未显示_\n"

    return context


def build_system_prompt(
    entity_context: Optional[str] = None,
    relations_context: Optional[str] = None,
    news_context: Optional[str] = None,
    additional_instructions: Optional[str] = None,
) -> str:
    """
    构建完整的系统提示词

    Args:
        entity_context: 实体上下文
        relations_context: 关系上下文
        news_context: 新闻上下文
        additional_instructions: 额外指令

    Returns:
        完整的系统提示词
    """
    prompt = SYSTEM_PROMPT_BASE + "\n\n"

    if entity_context:
        prompt += "---\n\n" + entity_context + "\n"

    if relations_context:
        prompt += "---\n\n" + relations_context + "\n"

    if news_context:
        prompt += "---\n\n" + news_context + "\n"

    if additional_instructions:
        prompt += "---\n\n" + additional_instructions + "\n"

    prompt += """---

请根据以上上下文信息回答用户的问题。如果用户的问题超出了当前上下文范围，请明确告知。"""

    return prompt


PROMPT_TEMPLATES = {
    "relation_analysis": """
请分析以下实体之间的关系网络，重点关注：
1. 核心关系类型和强度
2. 关系的时间演变趋势
3. 潜在的利益冲突或合作机会
4. 值得关注的风险点
""",
    "news_summary": """
请总结当前实体最近的新闻动态，包括：
1. 主要事件时间线
2. 关键事件的影响分析
3. 舆论关注焦点
4. 未来发展趋势预测
""",
    "deep_analysis": """
请对当前实体进行深度分析，包括：
1. 在关系网络中的位置和影响力
2. 主要合作伙伴和竞争对手
3. 历史事件对当前关系的影响
4. 未来可能的发展方向
""",
    "comparison": """
请比较以下实体的异同：
1. 基本属性对比
2. 关系网络对比
3. 新闻动态对比
4. 综合分析结论
""",
}


def get_prompt_template(template_name: str) -> Optional[str]:
    """获取预定义的提示词模板"""
    return PROMPT_TEMPLATES.get(template_name)
