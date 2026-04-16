"""
数据库访问层测试脚本
测试所有查询函数并验证数据正确性
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from database import (
    db,
    get_entity_by_id,
    get_entity_news,
    get_entity_relations,
    get_relation_details,
    get_statistics,
    search_entities,
    get_all_entity_types,
    get_all_relation_types,
)


def test_statistics():
    """测试统计信息"""
    print("\n" + "=" * 60)
    print("【测试1】数据库统计信息")
    print("=" * 60)

    stats = get_statistics()
    print(f"  实体总数: {stats['entity_count']}")
    print(f"  关系总数: {stats['relation_count']}")
    print(f"  文章总数: {stats['article_count']}")
    print(f"  提及总数: {stats['mention_count']}")

    assert stats["entity_count"] > 0, "实体数量应该大于0"
    assert stats["relation_count"] > 0, "关系数量应该大于0"
    print("  ✓ 统计信息测试通过")
    return stats


def test_entity_types():
    """测试实体类型获取"""
    print("\n" + "=" * 60)
    print("【测试2】实体类型列表")
    print("=" * 60)

    types = get_all_entity_types()
    print(f"  实体类型: {types}")
    assert len(types) > 0, "应该有实体类型"
    print("  ✓ 实体类型测试通过")
    return types


def test_relation_types():
    """测试关系类型获取"""
    print("\n" + "=" * 60)
    print("【测试3】关系类型列表")
    print("=" * 60)

    types = get_all_relation_types()
    print(f"  关系类型: {types}")
    assert len(types) > 0, "应该有关系类型"
    print("  ✓ 关系类型测试通过")
    return types


def test_search_entities():
    """测试实体搜索"""
    print("\n" + "=" * 60)
    print("【测试4】实体搜索功能")
    print("=" * 60)

    test_cases = ["Trump", "特朗普", "Biden", "China"]

    for keyword in test_cases:
        results = search_entities(keyword, limit=5)
        print(f"\n  搜索 '{keyword}': 找到 {len(results)} 个结果")
        for r in results:
            print(
                f"    - {r.entity.primary_name} ({r.entity.entity_type})"
                f" [匹配: {r.matched_name}, 类型: {r.name_type}]"
            )
        if results:
            assert results[0].entity.entity_id, "实体ID不应为空"
            assert results[0].entity.primary_name, "实体名称不应为空"

    print("\n  ✓ 实体搜索测试通过")
    return search_entities("Trump", limit=1)


def test_get_entity_by_id():
    """测试根据ID获取实体"""
    print("\n" + "=" * 60)
    print("【测试5】根据ID获取实体详情")
    print("=" * 60)

    search_results = search_entities("Trump", limit=1)
    if not search_results:
        print("  ⚠ 未找到测试实体，跳过测试")
        return None

    entity_id = search_results[0].entity.entity_id
    result = get_entity_by_id(entity_id)

    if result:
        print(f"\n  实体ID: {result.entity.entity_id}")
        print(f"  主名称: {result.entity.primary_name}")
        print(f"  类型: {result.entity.entity_type}")
        print(f"  文章数: {result.entity.article_count}")
        print(f"  名称变体数: {len(result.names)}")
        print("  名称列表:")
        for name in result.names:
            print(
                f"    - {name.name} ({name.name_type}, {name.language or '未知语言'})"
            )
        print(f"  关系数: {len(result.relations)}")

        assert result.entity.entity_id == entity_id, "实体ID应匹配"
        assert len(result.names) > 0, "应该有名称变体"

    print("\n  ✓ 实体详情测试通过")
    return result


def test_get_entity_relations():
    """测试获取实体关系"""
    print("\n" + "=" * 60)
    print("【测试6】获取实体关系")
    print("=" * 60)

    search_results = search_entities("Trump", limit=1)
    if not search_results:
        print("  ⚠ 未找到测试实体，跳过测试")
        return []

    entity_id = search_results[0].entity.entity_id
    relations = get_entity_relations(entity_id)

    print(f"\n  实体 {entity_id} 的关系:")
    for rel in relations[:10]:
        other_name = (
            rel.entity2_name
            if rel.entity1_id == entity_id
            else rel.entity1_name
        )
        print(
            f"    - {other_name}: {rel.relation_type}"
            f" (强度: {rel.strength}, 证据数: {rel.evidence_count})"
        )

    print(f"\n  共 {len(relations)} 条关系")
    print("  ✓ 关系查询测试通过")
    return relations


def test_get_relation_details():
    """测试获取关系详情"""
    print("\n" + "=" * 60)
    print("【测试7】获取关系详情")
    print("=" * 60)

    search_results = search_entities("Trump", limit=1)
    if not search_results:
        print("  ⚠ 未找到测试实体，跳过测试")
        return []

    entity_id = search_results[0].entity.entity_id
    relations = get_entity_relations(entity_id)

    if not relations:
        print("  ⚠ 未找到关系，跳过测试")
        return []

    first_rel = relations[0]
    other_id = (
        first_rel.entity2_id
        if first_rel.entity1_id == entity_id
        else first_rel.entity1_id
    )

    details = get_relation_details(entity_id, other_id)
    print(f"\n  {first_rel.entity1_name} <-> {first_rel.entity2_name} 的关系详情:")
    for detail in details[:5]:
        print(f"    - 类型: {detail['relation_type']}")
        print(f"      证据: {detail['evidence'][:100] if detail['evidence'] else 'N/A'}...")
        print(f"      日期: {detail['claim_date']}")
        print()

    print("  ✓ 关系详情测试通过")
    return details


def test_get_entity_news():
    """测试获取实体新闻"""
    print("\n" + "=" * 60)
    print("【测试8】获取实体相关新闻")
    print("=" * 60)

    search_results = search_entities("Trump", limit=1)
    if not search_results:
        print("  ⚠ 未找到测试实体，跳过测试")
        return []

    entity_id = search_results[0].entity.entity_id
    news_list = get_entity_news(entity_id, days=365, limit=10)

    print(f"\n  实体 {entity_id} 相关新闻 (最近365天):")
    for item in news_list[:5]:
        print(f"    - [{item.mention_role}] {item.news.title}")
        print(f"      发布: {item.news.published_at}")
        if item.mention_context:
            print(f"      上下文: {item.mention_context[:80]}...")

    print(f"\n  共 {len(news_list)} 条新闻")
    print("  ✓ 新闻查询测试通过")
    return news_list


def main():
    """运行所有测试"""
    print("\n" + "=" * 60)
    print("开始数据库访问层测试")
    print("=" * 60)

    try:
        test_statistics()
        test_entity_types()
        test_relation_types()
        test_search_entities()
        test_get_entity_by_id()
        test_get_entity_relations()
        test_get_relation_details()
        test_get_entity_news()

        print("\n" + "=" * 60)
        print("✅ 所有测试通过！")
        print("=" * 60)

    except AssertionError as e:
        print(f"\n❌ 测试失败: {e}")
        return 1
    except Exception as e:
        print(f"\n❌ 测试出错: {e}")
        import traceback

        traceback.print_exc()
        return 1
    finally:
        db.close()

    return 0


if __name__ == "__main__":
    exit(main())
