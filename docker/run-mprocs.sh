#!/bin/bash

# docker-compose.yml이 있는 디렉토리로 이동
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# .env 파일이 없으면 .env.example을 복사하여 생성
if [ ! -f .env ]; then
    echo "Creating .env from .env.example..."
    cp .env.example .env
fi

# mprocs 실행
mprocs
