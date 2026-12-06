#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

free_port() {
  local port="$1"
  local pids
  pids="$(lsof -ti :"$port" 2>/dev/null || true)"
  if [[ -n "$pids" ]]; then
    echo "Stopping existing process on port ${port}..."
    kill $pids 2>/dev/null || true
    sleep 0.5
  fi
}

free_port 8000
free_port 5173

if [[ ! -f "${ROOT_DIR}/.env" && -f "${ROOT_DIR}/.env.example" ]]; then
  cp "${ROOT_DIR}/.env.example" "${ROOT_DIR}/.env"
  echo "Created .env from .env.example"
fi

if [[ ! -x "${ROOT_DIR}/backend/.venv/bin/uvicorn" ]]; then
  echo "Error: backend/.venv not found. Create it with: python3 -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt"
  exit 1
fi

if [[ ! -d "${ROOT_DIR}/frontend/node_modules" ]]; then
  echo "Installing frontend dependencies..."
  npm --prefix "${ROOT_DIR}/frontend" install
fi

cleanup() {
  echo ""
  echo "Shutting down WebMorph..."
  if [[ -n "${BACK_PID:-}" ]]; then
    kill "${BACK_PID}" 2>/dev/null || true
  fi
  if [[ -n "${FRONT_PID:-}" ]]; then
    kill "${FRONT_PID}" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

echo "Applying database migrations..."
(cd "${ROOT_DIR}/backend" && ./.venv/bin/alembic upgrade head)

echo "Starting FastAPI backend at http://127.0.0.1:8000 ..."
(cd "${ROOT_DIR}/backend" && ./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload) &
BACK_PID=$!

echo "Starting Vite frontend at http://127.0.0.1:5173 ..."
(cd "${ROOT_DIR}/frontend" && npm run dev) &
FRONT_PID=$!

echo ""
echo "WebMorph is running!"
echo "  App URL : http://127.0.0.1:5173/"
echo "  API Docs: http://127.0.0.1:8000/docs"
echo "  Press Ctrl+C to stop both servers cleanly."
echo ""

wait "${BACK_PID}" "${FRONT_PID}"
