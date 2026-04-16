"""
关系图谱Agent后端集成测试脚本
测试所有REST API和WebSocket接口
"""
import asyncio
import json
import sys
import time
from pathlib import Path
from typing import Optional

import httpx
import websockets

BASE_URL = "http://localhost:8000"
WS_URL = "ws://localhost:8000/api/chat"
TIMEOUT = 30.0


class TestResult:
    """测试结果收集器"""
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors: list[dict] = []

    def add_pass(self, name: str):
        self.passed += 1
        print(f"  ✅ {name}")

    def add_fail(self, name: str, error: str):
        self.failed += 1
        self.errors.append({"name": name, "error": error})
        print(f"  ❌ {name}: {error}")

    def summary(self) -> str:
        total = self.passed + self.failed
        return f"\n{'='*50}\n测试结果: 通过 {self.passed}/{total}, 失败 {self.failed}/{total}\n{'='*50}"


result = TestResult()
client = httpx.AsyncClient(timeout=TIMEOUT)


async def test_health_check():
    """测试健康检查接口"""
    try:
        response = await client.get(f"{BASE_URL}/health")
        if response.status_code == 200:
            data = response.json()
            if data.get("status") == "healthy":
                result.add_pass("健康检查接口")
            else:
                result.add_fail("健康检查接口", f"状态异常: {data}")
        else:
            result.add_fail("健康检查接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("健康检查接口", str(e))


async def test_root_endpoint():
    """测试根路径接口"""
    try:
        response = await client.get(f"{BASE_URL}/")
        if response.status_code == 200:
            data = response.json()
            if "name" in data and "version" in data:
                result.add_pass("根路径接口")
            else:
                result.add_fail("根路径接口", f"响应格式错误: {data}")
        else:
            result.add_fail("根路径接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("根路径接口", str(e))


async def test_statistics():
    """测试统计接口"""
    try:
        response = await client.get(f"{BASE_URL}/api/statistics")
        if response.status_code == 200:
            data = response.json()
            required_fields = ["entity_count", "relation_count", "article_count", "mention_count"]
            if all(field in data for field in required_fields):
                result.add_pass(f"统计接口 (实体:{data['entity_count']}, 关系:{data['relation_count']})")
            else:
                result.add_fail("统计接口", f"缺少必要字段: {data}")
        else:
            result.add_fail("统计接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("统计接口", str(e))


async def test_types():
    """测试类型列表接口"""
    try:
        response = await client.get(f"{BASE_URL}/api/types")
        if response.status_code == 200:
            data = response.json()
            if "entity_types" in data and "relation_types" in data:
                entity_types = data["entity_types"]
                relation_types = data["relation_types"]
                result.add_pass(f"类型列表接口 (实体类型:{len(entity_types)}, 关系类型:{len(relation_types)})")
            else:
                result.add_fail("类型列表接口", f"响应格式错误: {data}")
        else:
            result.add_fail("类型列表接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("类型列表接口", str(e))


async def test_search_entities():
    """测试实体搜索接口"""
    test_cases = [
        ("特朗普", "中文搜索"),
        ("Trump", "英文搜索"),
        ("中国", "国家搜索"),
        ("拜登", "人物搜索"),
    ]
    
    for keyword, desc in test_cases:
        try:
            response = await client.get(
                f"{BASE_URL}/api/entities",
                params={"name": keyword, "limit": 5}
            )
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    if len(data) > 0:
                        first = data[0]
                        if "entity" in first and "matched_name" in first:
                            result.add_pass(f"实体搜索-{desc} (找到{len(data)}条)")
                        else:
                            result.add_fail(f"实体搜索-{desc}", f"响应格式错误: {first}")
                    else:
                        result.add_pass(f"实体搜索-{desc} (无结果)")
                else:
                    result.add_fail(f"实体搜索-{desc}", f"响应不是列表: {data}")
            else:
                result.add_fail(f"实体搜索-{desc}", f"状态码: {response.status_code}")
        except Exception as e:
            result.add_fail(f"实体搜索-{desc}", str(e))


async def test_get_entity():
    """测试获取实体详情接口"""
    try:
        search_response = await client.get(
            f"{BASE_URL}/api/entities",
            params={"name": "特朗普", "limit": 1}
        )
        if search_response.status_code != 200:
            result.add_fail("实体详情接口", "无法获取测试实体")
            return
        
        entities = search_response.json()
        if not entities:
            result.add_fail("实体详情接口", "数据库中没有测试实体")
            return
        
        entity_id = entities[0]["entity"]["entity_id"]
        
        response = await client.get(f"{BASE_URL}/api/entities/{entity_id}")
        if response.status_code == 200:
            data = response.json()
            if "entity" in data and "names" in data and "relations" in data:
                entity = data["entity"]
                result.add_pass(f"实体详情接口 (名称:{entity['primary_name']}, 关系:{len(data['relations'])})")
            else:
                result.add_fail("实体详情接口", f"响应格式错误: {data}")
        else:
            result.add_fail("实体详情接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("实体详情接口", str(e))


async def test_get_entity_relations():
    """测试获取实体关系接口"""
    try:
        search_response = await client.get(
            f"{BASE_URL}/api/entities",
            params={"name": "特朗普", "limit": 1}
        )
        if search_response.status_code != 200:
            result.add_fail("实体关系接口", "无法获取测试实体")
            return
        
        entities = search_response.json()
        if not entities:
            result.add_fail("实体关系接口", "数据库中没有测试实体")
            return
        
        entity_id = entities[0]["entity"]["entity_id"]
        
        response = await client.get(f"{BASE_URL}/api/entities/{entity_id}/relations")
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                result.add_pass(f"实体关系接口 (找到{len(data)}条关系)")
            else:
                result.add_fail("实体关系接口", f"响应不是列表: {data}")
        else:
            result.add_fail("实体关系接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("实体关系接口", str(e))


async def test_get_relation_details():
    """测试获取关系详情接口"""
    try:
        search_response = await client.get(
            f"{BASE_URL}/api/entities",
            params={"name": "特朗普", "limit": 1}
        )
        if search_response.status_code != 200:
            result.add_fail("关系详情接口", "无法获取测试实体")
            return
        
        entities = search_response.json()
        if not entities:
            result.add_fail("关系详情接口", "数据库中没有测试实体")
            return
        
        entity_id = entities[0]["entity"]["entity_id"]
        
        relations_response = await client.get(f"{BASE_URL}/api/entities/{entity_id}/relations")
        if relations_response.status_code != 200:
            result.add_fail("关系详情接口", "无法获取实体关系")
            return
        
        relations = relations_response.json()
        if not relations:
            result.add_pass("关系详情接口 (无关系数据)")
            return
        
        other_entity_id = relations[0]["entity2_id"] if relations[0]["entity1_id"] == entity_id else relations[0]["entity1_id"]
        
        response = await client.get(
            f"{BASE_URL}/api/relations",
            params={"entity1": entity_id, "entity2": other_entity_id}
        )
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                result.add_pass(f"关系详情接口 (找到{len(data)}条记录)")
            else:
                result.add_fail("关系详情接口", f"响应不是列表: {data}")
        else:
            result.add_fail("关系详情接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("关系详情接口", str(e))


async def test_get_entity_news():
    """测试获取实体新闻接口"""
    try:
        search_response = await client.get(
            f"{BASE_URL}/api/entities",
            params={"name": "特朗普", "limit": 1}
        )
        if search_response.status_code != 200:
            result.add_fail("实体新闻接口", "无法获取测试实体")
            return
        
        entities = search_response.json()
        if not entities:
            result.add_fail("实体新闻接口", "数据库中没有测试实体")
            return
        
        entity_id = entities[0]["entity"]["entity_id"]
        
        response = await client.get(
            f"{BASE_URL}/api/news",
            params={"entity_id": entity_id, "days": 30, "limit": 10}
        )
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                result.add_pass(f"实体新闻接口 (找到{len(data)}条新闻)")
            else:
                result.add_fail("实体新闻接口", f"响应不是列表: {data}")
        else:
            result.add_fail("实体新闻接口", f"状态码: {response.status_code}")
    except Exception as e:
        result.add_fail("实体新闻接口", str(e))


async def test_entity_not_found():
    """测试实体不存在的情况"""
    try:
        response = await client.get(f"{BASE_URL}/api/entities/nonexistent:entity")
        if response.status_code == 404:
            result.add_pass("实体不存在处理")
        else:
            result.add_fail("实体不存在处理", f"期望404，实际: {response.status_code}")
    except Exception as e:
        result.add_fail("实体不存在处理", str(e))


async def test_invalid_search_params():
    """测试无效搜索参数"""
    try:
        response = await client.get(
            f"{BASE_URL}/api/entities",
            params={"name": "", "limit": 5}
        )
        if response.status_code == 422:
            result.add_pass("无效参数验证")
        else:
            result.add_fail("无效参数验证", f"期望422，实际: {response.status_code}")
    except Exception as e:
        result.add_fail("无效参数验证", str(e))


async def test_websocket_connection():
    """测试WebSocket连接"""
    try:
        async with websockets.connect(WS_URL, close_timeout=5) as ws:
            await ws.send(json.dumps({"type": "clear"}))
            response = await asyncio.wait_for(ws.recv(), timeout=5)
            data = json.loads(response)
            if data.get("type") == "context_update":
                result.add_pass("WebSocket连接")
            else:
                result.add_fail("WebSocket连接", f"响应类型错误: {data}")
    except Exception as e:
        result.add_fail("WebSocket连接", str(e))


async def test_websocket_set_entity():
    """测试WebSocket设置实体"""
    try:
        search_response = await client.get(
            f"{BASE_URL}/api/entities",
            params={"name": "特朗普", "limit": 1}
        )
        if search_response.status_code != 200:
            result.add_fail("WebSocket设置实体", "无法获取测试实体")
            return
        
        entities = search_response.json()
        if not entities:
            result.add_fail("WebSocket设置实体", "数据库中没有测试实体")
            return
        
        entity_id = entities[0]["entity"]["entity_id"]
        
        async with websockets.connect(WS_URL, close_timeout=5) as ws:
            await ws.send(json.dumps({
                "type": "set_entity",
                "entity_id": entity_id
            }))
            response = await asyncio.wait_for(ws.recv(), timeout=5)
            data = json.loads(response)
            if data.get("type") == "context_update" and data.get("entity"):
                result.add_pass("WebSocket设置实体")
            else:
                result.add_fail("WebSocket设置实体", f"响应格式错误: {data}")
    except Exception as e:
        result.add_fail("WebSocket设置实体", str(e))


async def test_websocket_clear_history():
    """测试WebSocket清空历史"""
    try:
        async with websockets.connect(WS_URL, close_timeout=5) as ws:
            await ws.send(json.dumps({"type": "clear"}))
            response = await asyncio.wait_for(ws.recv(), timeout=5)
            data = json.loads(response)
            if data.get("type") == "context_update":
                result.add_pass("WebSocket清空历史")
            else:
                result.add_fail("WebSocket清空历史", f"响应类型错误: {data}")
    except Exception as e:
        result.add_fail("WebSocket清空历史", str(e))


async def test_websocket_invalid_message():
    """测试WebSocket无效消息"""
    try:
        async with websockets.connect(WS_URL, close_timeout=5) as ws:
            await ws.send(json.dumps({"type": "invalid_type"}))
            response = await asyncio.wait_for(ws.recv(), timeout=5)
            data = json.loads(response)
            if data.get("type") == "error":
                result.add_pass("WebSocket无效消息处理")
            else:
                result.add_fail("WebSocket无效消息处理", f"期望错误响应: {data}")
    except Exception as e:
        result.add_fail("WebSocket无效消息处理", str(e))


async def test_websocket_invalid_json():
    """测试WebSocket无效JSON"""
    try:
        async with websockets.connect(WS_URL, close_timeout=5) as ws:
            await ws.send("not a valid json")
            response = await asyncio.wait_for(ws.recv(), timeout=5)
            data = json.loads(response)
            if data.get("type") == "error":
                result.add_pass("WebSocket无效JSON处理")
            else:
                result.add_fail("WebSocket无效JSON处理", f"期望错误响应: {data}")
    except Exception as e:
        result.add_fail("WebSocket无效JSON处理", str(e))


async def test_api_response_time():
    """测试API响应时间"""
    endpoints = [
        ("/health", "健康检查"),
        ("/api/statistics", "统计接口"),
        ("/api/types", "类型接口"),
    ]
    
    for endpoint, name in endpoints:
        try:
            start = time.time()
            response = await client.get(f"{BASE_URL}{endpoint}")
            elapsed = (time.time() - start) * 1000
            
            if response.status_code == 200 and elapsed < 1000:
                result.add_pass(f"响应时间-{name} ({elapsed:.0f}ms)")
            elif response.status_code != 200:
                result.add_fail(f"响应时间-{name}", f"状态码: {response.status_code}")
            else:
                result.add_fail(f"响应时间-{name}", f"响应过慢: {elapsed:.0f}ms")
        except Exception as e:
            result.add_fail(f"响应时间-{name}", str(e))


async def run_all_tests():
    """运行所有测试"""
    print("\n" + "="*50)
    print("关系图谱Agent后端集成测试")
    print("="*50)
    
    print("\n[基础接口测试]")
    await test_health_check()
    await test_root_endpoint()
    
    print("\n[数据接口测试]")
    await test_statistics()
    await test_types()
    
    print("\n[实体接口测试]")
    await test_search_entities()
    await test_get_entity()
    await test_get_entity_relations()
    await test_get_relation_details()
    await test_get_entity_news()
    
    print("\n[异常处理测试]")
    await test_entity_not_found()
    await test_invalid_search_params()
    
    print("\n[WebSocket接口测试]")
    await test_websocket_connection()
    await test_websocket_set_entity()
    await test_websocket_clear_history()
    await test_websocket_invalid_message()
    await test_websocket_invalid_json()
    
    print("\n[性能测试]")
    await test_api_response_time()
    
    print(result.summary())
    
    await client.aclose()
    
    return result.failed == 0


if __name__ == "__main__":
    success = asyncio.run(run_all_tests())
    sys.exit(0 if success else 1)
