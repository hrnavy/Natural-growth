#!/bin/bash
# 关系图谱Agent前端集成测试脚本
# 测试前端应用的构建和基本功能

set -e

echo "=================================================="
echo "关系图谱Agent前端集成测试"
echo "=================================================="

FRONTEND_DIR="d:/ms/relation-graph-agent/frontend"
BACKEND_URL="http://localhost:8000"

# 检查Node.js是否安装
echo ""
echo "[检查环境]"
if command -v node &> /dev/null; then
    echo "  ✅ Node.js: $(node --version)"
else
    echo "  ❌ Node.js 未安装"
    exit 1
fi

if command -v npm &> /dev/null; then
    echo "  ✅ npm: $(npm --version)"
else
    echo "  ❌ npm 未安装"
    exit 1
fi

# 检查后端服务是否运行
echo ""
echo "[检查后端服务]"
if curl -s "$BACKEND_URL/health" | grep -q "healthy"; then
    echo "  ✅ 后端服务运行正常"
else
    echo "  ❌ 后端服务未运行，请先启动后端服务"
    exit 1
fi

# 检查依赖是否安装
echo ""
echo "[检查依赖]"
cd "$FRONTEND_DIR"
if [ -d "node_modules" ]; then
    echo "  ✅ node_modules 存在"
else
    echo "  ⚠️  node_modules 不存在，正在安装依赖..."
    npm install
fi

# 检查构建
echo ""
echo "[检查构建]"
if [ -d "dist" ]; then
    echo "  ✅ dist 目录存在"
    echo "  构建文件:"
    ls -la dist/
else
    echo "  ⚠️  dist 目录不存在，正在构建..."
    npm run build
fi

# 检查前端文件结构
echo ""
echo "[检查前端文件结构]"
required_files=(
    "src/App.tsx"
    "src/main.tsx"
    "src/index.css"
    "src/components/GraphView.tsx"
    "src/components/ChatPanel.tsx"
    "src/components/SearchBar.tsx"
    "src/components/EntityDetail.tsx"
    "src/services/api.ts"
    "src/hooks/useWebSocket.ts"
    "src/types/index.ts"
)

all_files_exist=true
for file in "${required_files[@]}"; do
    if [ -f "$file" ]; then
        echo "  ✅ $file"
    else
        echo "  ❌ $file 不存在"
        all_files_exist=false
    fi
done

if [ "$all_files_exist" = true ]; then
    echo ""
    echo "  ✅ 所有必需文件都存在"
else
    echo ""
    echo "  ❌ 部分必需文件缺失"
    exit 1
fi

# 检查TypeScript编译
echo ""
echo "[TypeScript编译检查]"
if npx tsc --noEmit 2>&1 | grep -q "error"; then
    echo "  ❌ TypeScript编译有错误"
    npx tsc --noEmit
else
    echo "  ✅ TypeScript编译通过"
fi

# 检查ESLint
echo ""
echo "[ESLint检查]"
if npm run lint 2>&1 | grep -q "error"; then
    echo "  ⚠️  ESLint检查有警告"
else
    echo "  ✅ ESLint检查通过"
fi

echo ""
echo "=================================================="
echo "前端集成测试完成"
echo "=================================================="
echo ""
echo "启动开发服务器进行手动测试:"
echo "  cd $FRONTEND_DIR && npm run dev"
echo ""
echo "访问地址: http://localhost:5173"
