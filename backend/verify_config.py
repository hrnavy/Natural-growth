"""
简单的配置验证脚本
"""
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

print("=" * 60)
print("验证本地LMStudio模型配置")
print("=" * 60)

try:
    from chat_agent import AgentManager
    
    print("\n✅ 配置成功！")
    print(f"默认模型: {AgentManager._default_model}")
    print(f"默认地址: {AgentManager._default_base_url}")
    print(f"默认API Key: {AgentManager._default_api_key}")
    
    print("\n" + "=" * 60)
    print("配置已完成，可以开始使用本地模型！")
    print("=" * 60)
    
except Exception as e:
    print(f"\n❌ 配置失败: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
