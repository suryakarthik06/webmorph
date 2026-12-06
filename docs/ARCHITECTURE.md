# WebMorph Architecture

## Pipeline Overview

Every user objective flows through a 6-node `langgraph.graph.StateGraph` (`backend/app/intent/langgraph_pipeline.py`) orchestrated by `WebMorphOrchestrator`:

```text
User Objective + Device Context + Preferences + DB History (+ Optional CSV/URL Dataset)
   │
   ▼
[1. Analysing intent]        ── IntentUnderstandingEngine (`google-genai` or Deterministic Fallback)
   │
   ▼
[2. Understanding context]   ── ContextAwarenessEngine (Device, Viewport, History, Accessibility)
   │
   ▼
[3. Selecting components]    ── DynamicUIGenerationEngine (Locked 15-Component Registry + Domain/Custom Data)
   │
   ▼
[4. Prioritizing information]── ComponentPrioritizationEngine (7-Factor Deterministic Scoring + Feedback Deltas)
   │
   ▼
[5. Reorganizing workspace]  ── AdaptiveNavigationEngine (Window-Routed Sequential Navigation)
   │
   ▼
[6. Finalizing interface]    ── WorkspaceConfigSchema Validation + Diff Explanation + DB Persistence
```

## Multi-Window & Real-Time Synchronization

- Workspace modules are separated into dedicated windows (`/workspace`, `/analytics`, `/records`, `/actions`, `/copilot`) plus standalone pop-out routes (`/popout/:windowKey`).
- Code splitting (`React.lazy` routes + Vite `manualChunks`) isolates chart, animation, and page bundles for fast initial load.
- Cross-window state stays synchronized via `BroadcastChannel("webmorph-window-sync")` (`WORKSPACE_SYNC`, `DRILL_SYNC`, `THEME_SYNC`, `CHAT_SYNC`).

## Gemini AI Co-Pilot & Safe Fallback

- **Intent & Chat (`backend/app/intent/llm_provider.py`)**: Uses the official `google-genai` SDK (`gemini-4-hydrogen` default; configurable across `gemini-3.5-flash-lite`, `gemini-4-neon`, `gemini-4-argon`), supporting streaming SSE chunks (`generate_content_stream`), function declarations (`morph_workspace`, `customize_layout`, `filter_workspace`, `execute_workspace_action`), and optional `gemini-3.8-flash-tts` speech output.
- **No external dependency lock-in**: Without a cloud key, a workspace-grounded co-pilot answers questions from live KPIs, insights, and records and emits executable UI commands cleanly offline.

## Security & Registry Isolation

- **No arbitrary code generation**: Frontend (`componentRegistry.tsx`) and backend (`registry.py`) enforce an identical allowlist of 15 `ComponentType` identifiers.
- **SSRF protection on URL ingestion**: `fetch_and_profile_url` rejects non-HTTP(S) URLs, metadata hosts, and private/loopback IPs.
- **Session & key safety**: `bcrypt` password hashing, JWT revocation in `revoked_tokens`, and backend-only API keys.

## Database Schema

Managed via SQLAlchemy 2.0 ORM (`backend/app/models/`) and Alembic revisions `20261205_0001` & `20261205_0002`:

- `users` & `revoked_tokens`
- `user_preferences` (including `preferred_gemini_model`)
- `intent_requests`
- `workspaces` & `workspace_configurations`
- `transformation_history`
- `workspace_chat_messages`
- `component_feedback` & `interaction_history`
