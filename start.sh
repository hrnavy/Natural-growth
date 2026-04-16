#!/bin/bash

echo "========================================"
echo "  关系图谱 Agent 启动脚本"
echo "========================================"
echo

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [ ! -f ".env" ]; then
    echo "[警告] 未找到 .env 文件"
    echo "[提示] 请复制 .env.example 为 .env 并配置"
    echo
fi

if [ ! -f ".env" ]; then
    read -p "请输入 MODELSCOPE_API_KEY: " MODELSCOPE_API_KEY
    export MODELSCOPE_API_KEY
fi

echo "[1/4] 检查 Python 环境..."
if ! command -v python3 &> /dev/null; then
    echo "[错误] 未找到 Python，请先安装 Python 3.13+"
    exit 1
fi

echo "[2/4] 检查 Node.js 环境..."
if ! command -v node &> /dev/null; then
    echo "[错误] 未找到 Node.js，请先安装 Node.js 18+"
    exit 1
fi

echo "[3/4] 构建前端..."
cd frontend
if [ ! -d "node_modules" ]; then
    echo "[提示] 安装前端依赖..."
    npm install
fi
npm run build
cd ..

echo "[4/4] 启动后端服务..."
cd backend

if [ -n "$MODELSCOPE_API_KEY" ]; then
    export MODELSCOPE_API_KEY
fi

echo
echo "========================================"
echo "  服务启动中..."
echo "  API 地址: http://localhost:8000"
echo "  API 文档: http://localhost:8000/docs"
echo "========================================"
echo

python3 run.py --host 0.0.0.0 --port 8000
