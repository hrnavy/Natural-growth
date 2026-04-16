"""
关系图谱Agent API服务启动脚本
使用uvicorn启动FastAPI应用
"""
import argparse
import os
import sys

import uvicorn


def main():
    parser = argparse.ArgumentParser(description="启动关系图谱Agent API服务")
    parser.add_argument(
        "--host",
        type=str,
        default="0.0.0.0",
        help="服务监听地址，默认 0.0.0.0",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=8000,
        help="服务监听端口，默认 8000",
    )
    parser.add_argument(
        "--reload",
        action="store_true",
        help="启用热重载模式（开发环境）",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=1,
        help="工作进程数量，默认 1",
    )
    args = parser.parse_args()

    backend_dir = os.path.dirname(os.path.abspath(__file__))
    if backend_dir not in sys.path:
        sys.path.insert(0, backend_dir)

    print(f"启动关系图谱Agent API服务...")
    print(f"地址: http://{args.host}:{args.port}")
    print(f"文档: http://{args.host}:{args.port}/docs")
    print(f"热重载: {'启用' if args.reload else '禁用'}")
    print("-" * 50)

    uvicorn.run(
        "api:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        workers=args.workers if not args.reload else 1,
    )


if __name__ == "__main__":
    main()
