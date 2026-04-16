"""
关系图谱Agent并发测试脚本
测试多用户并发访问和WebSocket多连接
"""
import asyncio
import json
import random
import sys
import time
from typing import Optional

import httpx
import websockets

BASE_URL = "http://localhost:8000"
WS_URL = "ws://localhost:8000/api/chat"
TIMEOUT = 60.0


class ConcurrentTestResult:
    """并发测试结果"""
    def __init__(self):
        self.total_requests = 0
        self.success_requests = 0
        self.failed_requests = 0
        self.total_time = 0.0
        self.errors: list[str] = []
        self.response_times: list[float] = []

    def add_success(self, response_time: float):
        self.success_requests += 1
        self.total_requests += 1
        self.response_times.append(response_time)

    def add_failure(self, error: str, response_time: float = 0):
        self.failed_requests += 1
        self.total_requests += 1
        self.errors.append(error)
        if response_time > 0:
            self.response_times.append(response_time)

    def get_stats(self) -> dict:
        if not self.response_times:
            return {"avg_time": 0, "min_time": 0, "max_time": 0}
        
        return {
            "avg_time": sum(self.response_times) / len(self.response_times) * 1000,
            "min_time": min(self.response_times) * 1000,
            "max_time": max(self.response_times) * 1000,
        }


async def test_concurrent_http_requests(num_users: int = 10, requests_per_user: int = 5):
    """测试并发HTTP请求"""
    print(f"\n[并发HTTP请求测试] {num_users}用户 x {requests_per_user}请求")
    
    result = ConcurrentTestResult()
    client = httpx.AsyncClient(timeout=TIMEOUT)
    
    search_keywords = ["特朗普", "拜登", "中国", "美国", "俄罗斯", "普京", "联合国", "欧盟"]
    
    async def user_session(user_id: int):
        for _ in range(requests_per_user):
            keyword = random.choice(search_keywords)
            start = time.time()
            try:
                response = await client.get(
                    f"{BASE_URL}/api/entities",
                    params={"name": keyword, "limit": 5}
                )
                elapsed = time.time() - start
                if response.status_code == 200:
                    result.add_success(elapsed)
                else:
                    result.add_failure(f"用户{user_id}: 状态码{response.status_code}", elapsed)
            except Exception as e:
                result.add_failure(f"用户{user_id}: {str(e)}")
    
    start_time = time.time()
    tasks = [user_session(i) for i in range(num_users)]
    await asyncio.gather(*tasks)
    total_time = time.time() - start_time
    
    await client.aclose()
    
    stats = result.get_stats()
    print(f"  总请求数: {result.total_requests}")
    print(f"  成功: {result.success_requests}, 失败: {result.failed_requests}")
    print(f"  总耗时: {total_time:.2f}s")
    print(f"  平均响应时间: {stats['avg_time']:.0f}ms")
    print(f"  最小响应时间: {stats['min_time']:.0f}ms")
    print(f"  最大响应时间: {stats['max_time']:.0f}ms")
    print(f"  QPS: {result.total_requests / total_time:.2f}")
    
    if result.errors:
        print(f"  错误示例: {result.errors[:3]}")
    
    return result.failed_requests == 0


async def test_concurrent_websocket_connections(num_connections: int = 5):
    """测试并发WebSocket连接"""
    print(f"\n[并发WebSocket连接测试] {num_connections}个连接")
    
    results = {"success": 0, "failed": 0, "errors": []}
    
    async def websocket_session(conn_id: int):
        try:
            async with websockets.connect(WS_URL, close_timeout=10) as ws:
                await ws.send(json.dumps({"type": "clear"}))
                response = await asyncio.wait_for(ws.recv(), timeout=10)
                data = json.loads(response)
                if data.get("type") == "context_update":
                    results["success"] += 1
                else:
                    results["failed"] += 1
                    results["errors"].append(f"连接{conn_id}: 响应类型错误")
        except Exception as e:
            results["failed"] += 1
            results["errors"].append(f"连接{conn_id}: {str(e)}")
    
    start_time = time.time()
    tasks = [websocket_session(i) for i in range(num_connections)]
    await asyncio.gather(*tasks)
    total_time = time.time() - start_time
    
    print(f"  成功: {results['success']}, 失败: {results['failed']}")
    print(f"  总耗时: {total_time:.2f}s")
    
    if results["errors"]:
        print(f"  错误示例: {results['errors'][:3]}")
    
    return results["failed"] == 0


async def test_websocket_concurrent_messages(num_connections: int = 3, messages_per_conn: int = 3):
    """测试WebSocket并发消息"""
    print(f"\n[WebSocket并发消息测试] {num_connections}连接 x {messages_per_conn}消息")
    
    results = {"success": 0, "failed": 0, "errors": []}
    
    async def websocket_message_session(conn_id: int):
        try:
            async with websockets.connect(WS_URL, close_timeout=30) as ws:
                for msg_id in range(messages_per_conn):
                    try:
                        await ws.send(json.dumps({"type": "clear"}))
                        response = await asyncio.wait_for(ws.recv(), timeout=10)
                        data = json.loads(response)
                        if data.get("type") == "context_update":
                            results["success"] += 1
                        else:
                            results["failed"] += 1
                    except asyncio.TimeoutError:
                        results["failed"] += 1
                        results["errors"].append(f"连接{conn_id}消息{msg_id}: 超时")
                    except Exception as e:
                        results["failed"] += 1
                        results["errors"].append(f"连接{conn_id}消息{msg_id}: {str(e)}")
        except Exception as e:
            results["errors"].append(f"连接{conn_id}: {str(e)}")
    
    start_time = time.time()
    tasks = [websocket_message_session(i) for i in range(num_connections)]
    await asyncio.gather(*tasks)
    total_time = time.time() - start_time
    
    total_messages = num_connections * messages_per_conn
    print(f"  总消息数: {total_messages}")
    print(f"  成功: {results['success']}, 失败: {results['failed']}")
    print(f"  总耗时: {total_time:.2f}s")
    
    if results["errors"]:
        print(f"  错误示例: {results['errors'][:3]}")
    
    return results["failed"] == 0


async def test_mixed_concurrent_access(num_users: int = 10):
    """测试混合并发访问（HTTP + WebSocket）"""
    print(f"\n[混合并发访问测试] {num_users}用户")
    
    results = {"http_success": 0, "http_failed": 0, "ws_success": 0, "ws_failed": 0}
    client = httpx.AsyncClient(timeout=TIMEOUT)
    
    async def http_user(user_id: int):
        try:
            response = await client.get(f"{BASE_URL}/api/statistics")
            if response.status_code == 200:
                results["http_success"] += 1
            else:
                results["http_failed"] += 1
        except Exception:
            results["http_failed"] += 1
    
    async def websocket_user(user_id: int):
        try:
            async with websockets.connect(WS_URL, close_timeout=10) as ws:
                await ws.send(json.dumps({"type": "clear"}))
                response = await asyncio.wait_for(ws.recv(), timeout=10)
                data = json.loads(response)
                if data.get("type") == "context_update":
                    results["ws_success"] += 1
                else:
                    results["ws_failed"] += 1
        except Exception:
            results["ws_failed"] += 1
    
    start_time = time.time()
    
    http_users = [http_user(i) for i in range(num_users // 2)]
    ws_users = [websocket_user(i) for i in range(num_users // 2, num_users)]
    
    await asyncio.gather(*http_users, *ws_users)
    
    total_time = time.time() - start_time
    
    await client.aclose()
    
    print(f"  HTTP请求: 成功{results['http_success']}, 失败{results['http_failed']}")
    print(f"  WebSocket: 成功{results['ws_success']}, 失败{results['ws_failed']}")
    print(f"  总耗时: {total_time:.2f}s")
    
    return results["http_failed"] == 0 and results["ws_failed"] == 0


async def test_sustained_load(duration_seconds: int = 10, requests_per_second: int = 5):
    """测试持续负载"""
    print(f"\n[持续负载测试] {duration_seconds}秒 @ {requests_per_second}请求/秒")
    
    result = ConcurrentTestResult()
    client = httpx.AsyncClient(timeout=TIMEOUT)
    
    async def make_request():
        start = time.time()
        try:
            response = await client.get(f"{BASE_URL}/api/statistics")
            elapsed = time.time() - start
            if response.status_code == 200:
                result.add_success(elapsed)
            else:
                result.add_failure(f"状态码{response.status_code}", elapsed)
        except Exception as e:
            result.add_failure(str(e))
    
    start_time = time.time()
    tasks = []
    
    for second in range(duration_seconds):
        for _ in range(requests_per_second):
            tasks.append(make_request())
            await asyncio.sleep(1.0 / requests_per_second)
    
    await asyncio.gather(*tasks)
    total_time = time.time() - start_time
    
    await client.aclose()
    
    stats = result.get_stats()
    print(f"  总请求数: {result.total_requests}")
    print(f"  成功: {result.success_requests}, 失败: {result.failed_requests}")
    print(f"  总耗时: {total_time:.2f}s")
    print(f"  平均响应时间: {stats['avg_time']:.0f}ms")
    print(f"  实际QPS: {result.total_requests / total_time:.2f}")
    
    return result.failed_requests == 0


async def run_all_tests():
    """运行所有并发测试"""
    print("\n" + "="*50)
    print("关系图谱Agent并发测试")
    print("="*50)
    
    all_passed = True
    
    all_passed &= await test_concurrent_http_requests(num_users=10, requests_per_user=5)
    all_passed &= await test_concurrent_websocket_connections(num_connections=5)
    all_passed &= await test_websocket_concurrent_messages(num_connections=3, messages_per_conn=3)
    all_passed &= await test_mixed_concurrent_access(num_users=10)
    all_passed &= await test_sustained_load(duration_seconds=5, requests_per_second=3)
    
    print("\n" + "="*50)
    if all_passed:
        print("所有并发测试通过!")
    else:
        print("部分测试失败，请检查错误信息")
    print("="*50)
    
    return all_passed


if __name__ == "__main__":
    success = asyncio.run(run_all_tests())
    sys.exit(0 if success else 1)
