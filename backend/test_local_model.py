"""
测试本地LMStudio模型配置
"""
import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from chat_agent import RelationGraphChatAgent, AgentManager
from context import ChatContext

async def test_local_model():
    """测试本地模型连接"""
    print("=" * 60)
    print("测试本地LMStudio模型配置")
    print("=" * 60)
    
    # 配置参数
    api_key = "lm-studio"
    model = "lmstudio-community/Qwen3.5-9B-GGUF-no-thinking"
    base_url = "http://127.0.0.1:1234/v1"
    
    print(f"\n配置信息:")
    print(f"  API Key: {api_key}")
    print(f"  模型: {model}")
    print(f"  Base URL: {base_url}")
    
    # 创建Agent
    print("\n创建Agent...")
    agent = RelationGraphChatAgent(
        api_key=api_key,
        model=model,
        base_url=base_url,
    )
    
    # 创建上下文
    context = ChatContext()
    
    # 设置测试实体
    print("\n设置测试实体: 特朗普")
    context.set_entity("person:donald_trump")
    
    # 发送测试消息
    print("\n发送测试消息: '你好，请介绍一下这个实体'")
    print("\nAI回复:")
    print("-" * 60)
    
    try:
        async for chunk in agent.chat("你好，请介绍一下这个实体", context):
            print(chunk, end="", flush=True)
        print("\n" + "-" * 60)
        print("\n✅ 本地模型连接成功！")
        return True
    except Exception as e:
        print(f"\n❌ 连接失败: {e}")
        print("\n请检查:")
        print("  1. LMStudio是否正在运行")
        print("  2. 模型是否已加载")
        print("  3. 服务地址是否正确 (http://127.0.0.1:1234)")
        return False

if __name__ == "__main__":
    success = asyncio.run(test_local_model())
    sys.exit(0 if success else 1)
