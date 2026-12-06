# WebMorph API Reference

Base URL: `/api/v1` (Interactive Swagger UI available at `/docs`)

## System & Registry

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | No | Service health and active database backend (`sqlite` or `postgresql`) |
| `GET` | `/ai-status` | No | Active AI mode (`llm` or `deterministic_fallback`), provider, model, and available Gemini tiers |
| `GET` | `/registry` | No | Metadata for the 15 approved adaptive UI registry components |

## Authentication

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | No | Create user account + default preferences and return JWT |
| `POST` | `/auth/login` | No | Authenticate credentials and issue JWT |
| `POST` | `/auth/logout` | Yes | Revoke current JWT `jti` server-side |
| `GET` | `/auth/me` | Yes | Current authenticated user profile |

## Adaptive Workspace & Custom Data

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/workspace/scenarios` | No | Canonical 4 interactive demo scenario definitions |
| `GET` | `/workspace/current` | Yes | Active workspace (auto-initializes executive pulse on first visit) |
| `POST` | `/workspace/morph` | Yes | Run full 6-engine morphing pipeline via HTTP |
| `POST` | `/workspace/upload-dataset` | Yes | Upload `.csv` or `.json` file (max 2 MB) and auto-profile into an adaptive workspace |
| `POST` | `/workspace/fetch-url` | Yes | Safely fetch public `http(s)` JSON/CSV endpoint (with SSRF guard) and auto-profile |
| `WS` | `/workspace/ws?token=...` | JWT | Real-time WebSocket streaming `morph_progress` (steps 1–6) and `workspace_ready` |
| `GET` | `/workspace/history` | Yes | List previously generated workspace summaries |
| `GET` | `/workspace/transformations` | Yes | Audit trail of workspace transitions and latencies |
| `GET` | `/workspace/{id}` | Yes | Fetch full workspace configuration by UUID |
| `POST` | `/workspace/{id}/restore` | Yes | Restore any saved workspace configuration as active |
| `POST` | `/workspace/{id}/undo` | Yes | Revert to parent/previous workspace |
| `PATCH` | `/workspace/{id}/layout` | Yes | Customize layout mode, pins, hidden components, or order |
| `POST` | `/workspace/{id}/action` | Yes | Execute domain resolution actions and mutate workspace state |

## Gemini AI Co-Pilot Chat

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/chat/{workspace_id}` | Yes | List persisted conversation messages for a workspace |
| `POST` | `/chat/{workspace_id}` | Yes | Send workspace-grounded prompt and execute any tool commands |
| `POST` | `/chat/{workspace_id}/stream` | Yes | Stream incremental SSE `delta` chunks followed by persisted `done` payload |
| `DELETE` | `/chat/{workspace_id}` | Yes | Clear chat history for a workspace |
| `POST` | `/chat/{workspace_id}/tts` | Yes | Optional Gemini `gemini-3.8-flash-tts` audio synthesis or browser fallback metadata |

## Preferences, Feedback & Evaluation

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `PUT` | `/preferences` | Yes | Read or update theme, density, layout, accessibility flags, AI provider, and `preferred_gemini_model` |
| `POST` / `GET` | `/feedback` | Yes | Submit or list component feedback (`pin`, `hide`, `reorder`, `reject`, `upvote`) |
| `GET` | `/feedback/weights` | Yes | Net learned score deltas per intent category and component type |
| `POST` / `GET` | `/feedback/interactions` | Yes | Log or list interaction telemetry |
| `GET` | `/evaluation/metrics` | Yes | Live measured latencies, relevance score, AI mode mix, and correction frequency |
| `POST` | `/evaluation/benchmark` | Yes | Execute the 14-case intent classification & component recall benchmark |
| `POST` | `/evaluation/transform-timing` | Yes | Record frontend measured `ui_transform_ms` |
