@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

echo ========================================
echo   关系图谱 Agent 启动脚本
echo ========================================
echo.

set SCRIPT_DIR=%~dp0
cd /d "%SCRIPT_DIR%"

if not exist ".env" (
    echo [警告] 未找到 .env 文件
    echo [提示] 请复制 .env.example 为 .env 并配置
    echo.
)

if not exist ".env" (
    set /p MODELSCOPE_API_KEY="请输入 MODELSCOPE_API_KEY: "
)

echo [1/4] 检查 Python 环境...
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Python，请先安装 Python 3.13+
    pause
    exit /b 1
)

echo [2/4] 检查 Node.js 环境...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Node.js，请先安装 Node.js 18+
    pause
    exit /b 1
)

echo [3/4] 构建前端...
cd frontend
if not exist "node_modules" (
    echo [提示] 安装前端依赖...
    call npm install
)
call npm run build
cd ..

echo [4/4] 启动后端服务...
cd backend

if defined MODELSCOPE_API_KEY (
    set MODELSCOPE_API_KEY=%MODELSCOPE_API_KEY%
)

echo.
echo ========================================
echo   服务启动中...
echo   API 地址: http://localhost:8000
echo   API 文档: http://localhost:8000/docs
echo ========================================
echo.

python run.py --host 0.0.0.0 --port 8000

pause
