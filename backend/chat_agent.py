"""
关系图谱对话Agent
基于ms-agent框架，添加数据库上下文感知能力
"""
import asyncio
import os
from typing import AsyncGenerator, Optional

from ms_agent import LLMAgent
from ms_agent.config import Config
from ms_agent.llm.utils import Message
from omegaconf import DictConfig, OmegaConf

from context import ChatContext, ContextManager


class RelationGraphChatAgent:
    """
    关系图谱对话Agent

    继承ms-agent的LLMAgent能力，添加：
    - 数据库上下文感知
    - 实体关系分析
    - 新闻查询能力
    """

    def __init__(
        self,
        api_key: str = "lm-studio",
        model: str = "lmstudio-community/Qwen3.5-9B-GGUF-no-thinking",
        temperature: float = 0.7,
        max_tokens: int = 4096,
        base_url: str = "http://127.0.0.1:1234/v1",
    ):
        """
        初始化对话Agent

        Args:
            api_key: API Key（本地模型可使用任意值）
            model: 模型名称
            temperature: 温度参数
            max_tokens: 最大token数
            base_url: API基础URL（本地模型地址）
        """
        config = self._create_config(api_key, model, temperature, max_tokens, base_url)
        self.agent = LLMAgent(config=config)
        self._initialized = False

    def _create_config(
        self,
        api_key: str,
        model: str,
        temperature: float,
        max_tokens: int,
        base_url: str,
    ) -> DictConfig:
        """创建Agent配置"""
        config_dict = {
            'llm': {
                'service': 'openai',
                'model': model,
                'openai_api_key': api_key,
                'openai_base_url': base_url,
                'temperature': temperature,
                'max_tokens': max_tokens,
            },
            'generation_config': {
                'temperature': temperature,
                'stream': True,
            },
        }
        return OmegaConf.create(config_dict)

    async def _ensure_initialized(self) -> None:
        """确保Agent已初始化"""
        if not self._initialized:
            self.agent.prepare_llm()
            self.agent.prepare_runtime()
            await self.agent.prepare_tools()
            self._initialized = True

    async def chat(
        self,
        user_message: str,
        context: ChatContext,
        stream: bool = True,
    ) -> AsyncGenerator[str, None]:
        """
        发送消息并获取回复

        Args:
            user_message: 用户消息
            context: 对话上下文
            stream: 是否流式输出

        Yields:
            流式输出的文本片段
        """
        await self._ensure_initialized()

        context.add_message("user", user_message)

        system_prompt = context.build_system_prompt()

        messages = [Message(role="system", content=system_prompt)]
        for msg in context.get_messages_for_llm():
            messages.append(Message(role=msg["role"], content=msg["content"]))

        generator = await self.agent.run(messages=messages, stream=stream)

        full_response = ""
        async for response_messages in generator:
            if response_messages:
                latest_content = response_messages[-1].content
                new_content = latest_content[len(full_response):]
                if new_content:
                    full_response = latest_content
                    yield new_content

        context.add_message("assistant", full_response)

    async def chat_complete(
        self,
        user_message: str,
        context: ChatContext,
    ) -> str:
        """
        发送消息并获取完整回复（非流式）

        Args:
            user_message: 用户消息
            context: 对话上下文

        Returns:
            完整的回复文本
        """
        await self._ensure_initialized()

        context.add_message("user", user_message)

        system_prompt = context.build_system_prompt()

        messages = [Message(role="system", content=system_prompt)]
        for msg in context.get_messages_for_llm():
            messages.append(Message(role=msg["role"], content=msg["content"]))

        result = await self.agent.run(messages=messages, stream=False)

        if result:
            response = result[-1].content
            context.add_message("assistant", response)
            return response

        return ""

    async def set_context_entity(
        self,
        entity_id: str,
        context: ChatContext,
    ) -> bool:
        """
        设置上下文实体

        Args:
            entity_id: 实体ID
            context: 对话上下文

        Returns:
            是否成功设置
        """
        return context.set_entity(entity_id)


class AgentManager:
    """
    Agent管理器

    管理多个会话的Agent实例，支持会话隔离
    """
    _agents: dict[str, RelationGraphChatAgent] = {}
    _default_api_key: str = "lm-studio"
    _default_model: str = "lmstudio-community/Qwen3.5-9B-GGUF-no-thinking"
    _default_base_url: str = "http://127.0.0.1:1234/v1"

    @classmethod
    def configure(
        cls,
        api_key: str = "lm-studio",
        model: str = "lmstudio-community/Qwen3.5-9B-GGUF-no-thinking",
        base_url: str = "http://127.0.0.1:1234/v1",
    ) -> None:
        """
        配置默认参数

        Args:
            api_key: API Key（本地模型可使用任意值）
            model: 模型名称
            base_url: API基础URL（本地模型地址）
        """
        cls._default_api_key = api_key
        cls._default_model = model
        cls._default_base_url = base_url

    @classmethod
    def get_agent(cls, session_id: str) -> RelationGraphChatAgent:
        """
        获取或创建会话Agent

        Args:
            session_id: 会话ID

        Returns:
            Agent实例
        """
        if session_id not in cls._agents:
            cls._agents[session_id] = RelationGraphChatAgent(
                api_key=cls._default_api_key,
                model=cls._default_model,
                base_url=cls._default_base_url,
            )
        return cls._agents[session_id]

    @classmethod
    def remove_agent(cls, session_id: str) -> None:
        """
        移除会话Agent

        Args:
            session_id: 会话ID
        """
        if session_id in cls._agents:
            del cls._agents[session_id]

    @classmethod
    def clear_all(cls) -> None:
        """清空所有会话"""
        cls._agents.clear()
