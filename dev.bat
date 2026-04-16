@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

echo ========================================
echo   关系图谱 Agent 开发环境启动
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

echo [1/3] 检查环境...
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Python
    pause
    exit /b 1
)

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Node.js
    pause
    exit /b 1
)

echo [2/3] 启动后端服务（开发模式）...
cd backend

if defined MODELSCOPE_API_KEY (
    set MODELSCOPE_API_KEY=%MODELSCOPE_API_KEY%
)

start "后端服务" cmd /k "python run.py --host 0.0.0.0 --port 8000 --reload"

cd ..

echo [3/3] 启动前端开发服务器...
cd frontend

if not exist "node_modules" (
    echo [提示] 安装前端依赖...
    call npm install
)

start "前端服务" cmd /k "npm run dev"

cd ..

echo.
echo ========================================
echo   开发环境已启动！
echo   后端地址: http://localhost:8000
echo   后端文档: http://localhost:8000/docs
echo   前端地址: http://localhost:5173
echo ========================================
echo.
echo [提示] 按任意键退出此窗口
echo [提示] 后端和前端服务将在独立窗口运行
echo.

pause
