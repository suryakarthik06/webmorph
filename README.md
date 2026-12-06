# WebMorph — Interfaces That Reconfigure Around User Intent

**Intent-Adaptive Multi-Window Enterprise Workspace Platform**

WebMorph is an AI-powered adaptive workspace platform whose **entire interface restructures itself**—layout topology, dedicated workspace windows, information hierarchy, component selection, task-specific navigation, density, and interactive controls—around the user's natural-language objective, device context, accessibility preferences, and persisted interaction history.

---

## Key Capabilities

1. **Six Core Adaptive Engines** (`backend/app/`)
   - **Engine 1 — Intent Understanding (`app/intent/`)**: Uses Google Gemini (`google-genai`, default `gemini-4-hydrogen`) / multi-provider LLMs or deterministic fallback to classify objectives into intent categories, extract entities, time ranges, constraints, priority, and workflow steps.
   - **Engine 2 — Context Awareness (`app/context/interpreter.py`)**: Incorporates device type, viewport dimensions, interaction history, urgency, and accessibility flags (`high_contrast`, `reduced_motion`, `large_text`, `screen_reader_optimized`, `keyboard_first`).
   - **Engine 3 — Dynamic UI Generation (`app/ui_generation/`)**: Selects strictly from 15 allowlisted, schema-validated registry components (`COMPONENT_REGISTRY`), rejecting arbitrary LLM markup or unregistered component names.
   - **Engine 4 — Component Prioritization (`app/prioritization/scorer.py`)**: Deterministic 7-factor weighted scorer combining intent relevance, task importance, user preferences, urgency alignment, screen fit, accessibility fit, and historical feedback deltas.
   - **Engine 5 — Adaptive Navigation (`app/navigation/builder.py`)**: Builds sequential task-specific workflow steps linked directly to their target workspace window and widget.
   - **Engine 6 — Feedback & Adaptation (`app/feedback/tracker.py`)**: Persists pins, hides, reorders, rejections, and layout changes in PostgreSQL/SQLite to adjust future priority weights automatically.
2. **Dedicated Multi-Window Interface + Live Pop-Out Windows**
   - Split cleanly across focused windows (`Command & Overview` `/workspace`, `Charts & Insights` `/analytics`, `Records & CSV Studio` `/records`, `Actions & Context` `/actions`, `Gemini AI Co-Pilot` `/copilot`, `History` `/history`, `Evaluation` `/evaluation`, and `Settings` `/settings`).
   - Every window includes a **Pop Out** action launching `/popout/:windowKey` synchronized live via `BroadcastChannel`.
3. **Conversational Gemini AI Co-Pilot & UI Function Calling**
   - Workspace-grounded multi-turn chat (`POST /api/v1/chat/{workspace_id}/stream`) with Server-Sent Events (SSE) token streaming, Gemini tool declarations (`morph_workspace`, `customize_layout`, `filter_workspace`, `execute_workspace_action`), persistent per-workspace chat history, voice dictation, and speech playback (`gemini-3.8-flash-tts` / browser TTS fallback).
4. **Custom CSV / JSON Upload & Live REST JSON API Fetcher**
   - Drop local `.csv` / `.json` files (`POST /api/v1/workspace/upload-dataset`) or fetch public HTTP/HTTPS JSON feeds (`POST /api/v1/workspace/fetch-url`) to auto-profile KPIs, charts, facet filters, and tables, plus a 5-second **Live Pulse** telemetry simulator in Charts & Insights.
5. **Glossy Purple Chrome + Metallic Silver Bezel Dual-Theme UI**
   - Interactive floating `WebMorph` 3D chrome sphere hero on `/`, smooth hanging pull-cord light/dark switch (`Purple Chrome` dark / `Iridescent Pearl` light), `Cmd+K` global command palette, linked cross-widget chart filtering, drag-and-drop widget reordering, and Markdown Brief (`.md`) / CSV exports.

---

## Project Structure

```text
webmorph/
├── docker-compose.yml
├── render.yaml
├── .env.example
├── .gitignore
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   └── DEMO_GUIDE.md
├── backend/
│   ├── Dockerfile
│   ├── alembic.ini
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       ├── api/routes/         # auth, workspace, chat, feedback, preferences, evaluation, health
│       ├── core/               # settings, security, rate limiting, logging
│       ├── database/           # SQLAlchemy base/session + Alembic 0001 & 0002 migrations
│       ├── datasets/           # 4 domain scenarios, 14-case benchmark, CSV/URL profiler
│       ├── engines/            # 6-stage LangGraph orchestrator
│       ├── intent/             # google-genai + multi-provider LLM + deterministic engine
│       ├── context/            # device + accessibility context interpreter
│       ├── ui_generation/      # 15-component strict registry & builders
│       ├── prioritization/     # 7-factor scorer
│       ├── navigation/         # task-specific adaptive workflow builder
│       ├── feedback/           # persistent learning weights
│       ├── models/             # ORM tables incl. workspace_chat_messages
│       ├── schemas/            # strict Pydantic v2 contracts
│       ├── services/           # workspace & evaluation services
│       └── tests/              # Pytest API, WebSocket, SSE, CSV, SSRF & engine suite
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── vercel.json
    ├── vite.config.ts          # React.lazy route chunks + vendor splitting
    ├── playwright.config.ts
    ├── e2e/                    # Chromium E2E + Axe WCAG audit specs
    └── src/
        ├── adaptive-ui/        # 15 validated widgets + drag/drop shell
        ├── components/         # GeminiChatPanel, CommandPalette, UploadDatasetModal, HangingLampToggle
        ├── hooks/              # WebSocket morph stream hook
        ├── intent/             # IntentCommandBar with voice dictation
        ├── layouts/            # Floating glossy DashboardLayout
        ├── navigation/         # Multi-window AdaptiveSidebar
        ├── pages/              # Landing, Workspace, Analytics, Records, Actions, Copilot, Popout, History, Evaluation, Settings
        ├── services/           # HTTP + SSE stream + multipart API client
        ├── store/              # Zustand auth & workspace stores
        └── utils/              # windowSync BroadcastChannel, exportBrief, voice helpers
```

---

## Running Locally (Development)

### Quick One-Command Start (Recommended)

```bash
./start.sh
```

Or inside **VS Code**, press `Cmd+Shift+B` (`Tasks: Run Build Task` → **Start WebMorph (Backend + Frontend)**) to launch both servers side-by-side.

### 1. Environment Setup

```bash
cp .env.example .env
```

> By default, WebMorph runs with `DATABASE_URL=sqlite:///./webmorph.db` and `LLM_PROVIDER=deterministic`. To enable live cloud Gemini, set `LLM_PROVIDER=gemini`, `GEMINI_MODEL=gemini-4-hydrogen`, and `GOOGLE_API_KEY=...` in `.env`.

### 2. Backend (FastAPI + Alembic + LangGraph + Google GenAI)

```bash
cd backend
./.venv/bin/alembic upgrade head
./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- Swagger / OpenAPI docs: `http://127.0.0.1:8000/docs`
- Seeded demo credentials: `demo@webmorph.ai` / `WebMorph2026!`

### 3. Frontend (React + TypeScript + Vite)

```bash
cd frontend
npm run dev
```

- Open `http://127.0.0.1:5173/`

---

## Running with Docker Compose (PostgreSQL + Backend + Frontend)

```bash
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000`
- PostgreSQL: `localhost:5432`

---

## Running the Test Suites

### Backend Tests (Pytest)

```bash
cd backend
./.venv/bin/pytest app/tests -v
```

### Frontend Unit Tests, Build & E2E + WCAG Audit

```bash
cd frontend
npm test
npm run build
npm run test:e2e
```
