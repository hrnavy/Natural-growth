"""
关系图谱对话Agent测试脚本
测试不同场景的对话功能
"""
import asyncio
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from chat_agent import AgentManager, RelationGraphChatAgent
from context import ChatContext
import database as db


async def test_context_management():
    """测试上下文管理功能"""
    print("\n" + "=" * 60)
    print("测试1: 上下文管理功能")
    print("=" * 60)

    context = ChatContext()

    stats = db.get_statistics()
    print(f"\n数据库统计: {stats}")

    if stats["entity_count"] == 0:
        print("数据库中没有实体，跳过实体相关测试")
        return

    entities = db.search_entities("中国", limit=1)
    if not entities:
        entities = db.search_entities("", limit=1)

    if entities:
        entity = entities[0].entity
        print(f"\n设置实体: {entity.primary_name} ({entity.entity_id})")

        success = context.set_entity(entity.entity_id)
        print(f"设置结果: {'成功' if success else '失败'}")

        if success:
            print(f"当前实体: {context.current_entity.primary_name}")
            print(f"关系数量: {len(context.visible_relations)}")
            print(f"新闻数量: {len(context.related_news)}")

            system_prompt = context.build_system_prompt()
            print(f"\n系统提示词长度: {len(system_prompt)} 字符")
            print("系统提示词预览:")
            print("-" * 40)
            print(system_prompt[:500] + "..." if len(system_prompt) > 500 else system_prompt)
    else:
        print("未找到任何实体")


async def test_chat_agent_basic():
    """测试基础对话功能"""
    print("\n" + "=" * 60)
    print("测试2: 基础对话功能")
    print("=" * 60)

    api_key = os.environ.get("MODELSCOPE_API_KEY", "")
    if not api_key:
        print("\n警告: 未设置 MODELSCOPE_API_KEY 环境变量")
        print("请设置环境变量后重试:")
        print("  Windows: set MODELSCOPE_API_KEY=your-api-key")
        print("  Linux/Mac: export MODELSCOPE_API_KEY=your-api-key")
        return

    AgentManager.configure(api_key=api_key)

    context = ChatContext()

    entities = db.search_entities("", limit=1)
    if entities:
        entity = entities[0].entity
        context.set_entity(entity.entity_id)
        print(f"\n已设置实体上下文: {entity.primary_name}")

    agent = AgentManager.get_agent("test_session")

    print("\n测试问题: 这个实体有什么关系？")
    print("-" * 40)

    try:
        response = await agent.chat_complete("这个实体有什么关系？", context)
        print(f"回答: {response}")
    except Exception as e:
        print(f"错误: {e}")


async def test_chat_agent_streaming():
    """测试流式对话功能"""
    print("\n" + "=" * 60)
    print("测试3: 流式对话功能")
    print("=" * 60)

    api_key = os.environ.get("MODELSCOPE_API_KEY", "")
    if not api_key:
        print("\n跳过: 未设置 MODELSCOPE_API_KEY 环境变量")
        return

    AgentManager.configure(api_key=api_key)

    context = ChatContext()

    entities = db.search_entities("", limit=1)
    if entities:
        entity = entities[0].entity
        context.set_entity(entity.entity_id)
        print(f"\n已设置实体上下文: {entity.primary_name}")

    agent = AgentManager.get_agent("test_stream_session")

    print("\n测试问题: 请简单介绍一下这个实体")
    print("-" * 40)
    print("流式输出: ", end="", flush=True)

    try:
        async for chunk in agent.chat("请简单介绍一下这个实体", context, stream=True):
            print(chunk, end="", flush=True)
        print("\n")
    except Exception as e:
        print(f"\n错误: {e}")


async def test_multi_turn_conversation():
    """测试多轮对话"""
    print("\n" + "=" * 60)
    print("测试4: 多轮对话")
    print("=" * 60)

    api_key = os.environ.get("MODELSCOPE_API_KEY", "")
    if not api_key:
        print("\n跳过: 未设置 MODELSCOPE_API_KEY 环境变量")
        return

    AgentManager.configure(api_key=api_key)

    context = ChatContext()

    entities = db.search_entities("", limit=1)
    if entities:
        entity = entities[0].entity
        context.set_entity(entity.entity_id)
        print(f"\n已设置实体上下文: {entity.primary_name}")

    agent = AgentManager.get_agent("test_multi_turn")

    questions = [
        "这个实体是什么类型的？",
        "它有哪些主要关系？",
        "最近有什么相关新闻吗？",
    ]

    for i, question in enumerate(questions, 1):
        print(f"\n第{i}轮 - 问题: {question}")
        print("-" * 40)
        try:
            response = await agent.chat_complete(question, context)
            print(f"回答: {response[:200]}..." if len(response) > 200 else f"回答: {response}")
        except Exception as e:
            print(f"错误: {e}")
            break


async def test_websocket_client():
    """测试WebSocket客户端"""
    print("\n" + "=" * 60)
    print("测试5: WebSocket客户端模拟")
    print("=" * 60)

    try:
        import websockets
    except ImportError:
        print("\n跳过: 需要安装 websockets 库")
        print("安装命令: pip install websockets")
        return

    api_key = os.environ.get("MODELSCOPE_API_KEY", "")
    if not api_key:
        print("\n跳过: 未设置 MODELSCOPE_API_KEY 环境变量")
        return

    uri = "ws://localhost:8000/api/chat"

    print(f"\n连接到: {uri}")
    print("注意: 请确保API服务已启动 (python run.py)")

    try:
        async with websockets.connect(uri) as websocket:
            await websocket.send(json.dumps({
                "type": "configure",
                "api_key": api_key
            }))

            entities = db.search_entities("", limit=1)
            if entities:
                entity = entities[0].entity
                await websocket.send(json.dumps({
                    "type": "set_entity",
                    "entity_id": entity.entity_id
                }))
                print(f"已设置实体: {entity.primary_name}")

            await websocket.send(json.dumps({
                "type": "message",
                "content": "请简单介绍一下这个实体"
            }))

            print("\n流式响应:")
            print("-" * 40)
            while True:
                response = await websocket.recv()
                data = json.loads(response)
                if data["type"] == "text":
                    print(data["content"], end="", flush=True)
                elif data["type"] == "done":
                    print("\n[完成]")
                    break
                elif data["type"] == "error":
                    print(f"\n错误: {data['content']}")
                    break

    except Exception as e:
        print(f"\n连接错误: {e}")
        print("请确保API服务已启动")


async def main():
    """运行所有测试"""
    print("=" * 60)
    print("关系图谱对话Agent测试")
    print("=" * 60)

    await test_context_management()
    await test_chat_agent_basic()
    await test_chat_agent_streaming()
    await test_multi_turn_conversation()

    print("\n" + "=" * 60)
    print("测试完成!")
    print("=" * 60)

    print("\nWebSocket测试需要API服务运行，请手动执行:")
    print("  1. 启动API服务: cd backend && python run.py")
    print("  2. 运行WebSocket测试: python test_chat.py --websocket")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--websocket":
        asyncio.run(test_websocket_client())
    else:
        asyncio.run(main())
