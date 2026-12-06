from __future__ import annotations

import uuid


def _register_and_headers(client, email_prefix="tester"):
    email = f"{email_prefix}-{uuid.uuid4().hex[:8]}@webmorph.ai"
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "QA Test Architect",
            "password": "StrongPassword2026!",
            "role": "QA Lead",
        },
    )
    assert resp.status_code == 201, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}, token, email


def test_auth_lifecycle_and_protected_routes(client):
    # Protected endpoint requires auth
    unauth = client.get("/api/v1/workspace/current")
    assert unauth.status_code == 401

    headers, token, email = _register_and_headers(client, "auth")
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == email

    # Logout revokes JWT server-side
    logout_resp = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200

    me_after_logout = client.get("/api/v1/auth/me", headers=headers)
    assert me_after_logout.status_code == 401

    # Login issues fresh valid token
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword2026!"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["access_token"] != token


def test_workspace_morph_restore_undo_feedback_and_actions(client):
    headers, _token, _email = _register_and_headers(client, "morph")

    # 1. Morph into Financial Investigation
    fin_resp = client.post(
        "/api/v1/workspace/morph",
        headers=headers,
        json={
            "objective": "Investigate today's failed transactions and identify the most common failure reasons.",
            "device_context": {"device_type": "desktop", "screen_width": 1440, "screen_height": 900},
        },
    )
    assert fin_resp.status_code == 200, fin_resp.text
    fin_ws = fin_resp.json()
    assert fin_ws["intent_category"] == "financial_investigation"
    fin_nav_labels = [n["label"] for n in fin_ws["config"]["adaptive_navigation"]]

    # 2. Execute domain action on Financial workspace
    act_resp = client.post(
        f"/api/v1/workspace/{fin_ws['id']}/action",
        headers=headers,
        json={"action_id": "retry_recoverable_batch"},
    )
    assert act_resp.status_code == 200
    assert "retry" in act_resp.json()["message"].lower()

    # 3. Morph into Sales Analysis -> navigation & layout must visibly change
    sales_resp = client.post(
        "/api/v1/workspace/morph",
        headers=headers,
        json={
            "objective": "Compare this quarter's sales across different regions.",
            "device_context": {"device_type": "desktop", "screen_width": 1440, "screen_height": 900},
            "from_workspace_id": fin_ws["id"],
        },
    )
    assert sales_resp.status_code == 200
    sales_ws = sales_resp.json()
    assert sales_ws["intent_category"] == "sales_analysis"
    sales_nav_labels = [n["label"] for n in sales_ws["config"]["adaptive_navigation"]]
    assert sales_nav_labels != fin_nav_labels

    # 4. Submit negative feedback on pie_chart in sales_analysis & verify adaptation
    fb_resp = client.post(
        "/api/v1/feedback",
        headers=headers,
        json={
            "workspace_id": sales_ws["id"],
            "intent_category": "sales_analysis",
            "component_id": "sales-product-pie",
            "component_type": "pie_chart",
            "feedback_type": "reject",
            "reason": "Prefer table view",
        },
    )
    assert fb_resp.status_code == 201

    weights_resp = client.get("/api/v1/feedback/weights", headers=headers)
    assert weights_resp.status_code == 200
    assert any(
        w["component_type"] == "pie_chart" and w["net_weight_delta"] < 0
        for w in weights_resp.json()
    )

    # Re-morph same category and confirm feedback_delta applied
    sales_again = client.post(
        "/api/v1/workspace/morph",
        headers=headers,
        json={"objective": "Compare this quarter's sales across different regions."},
    ).json()
    pie_comp = next(c for c in sales_again["config"]["components"] if c["component_type"] == "pie_chart")
    assert pie_comp["score_breakdown"]["feedback_delta"] < 0

    # 5. Undo back to previous workspace & restore Financial workspace explicitly
    undo_resp = client.post(f"/api/v1/workspace/{sales_again['id']}/undo", headers=headers)
    assert undo_resp.status_code == 200

    restore_resp = client.post(f"/api/v1/workspace/{fin_ws['id']}/restore", headers=headers)
    assert restore_resp.status_code == 200
    assert restore_resp.json()["id"] == fin_ws["id"]
    assert restore_resp.json()["is_restored"] is True

    # 6. Check history, preferences, and evaluation metrics
    hist = client.get("/api/v1/workspace/history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) >= 3

    pref_resp = client.put(
        "/api/v1/preferences",
        headers=headers,
        json={"theme": "dark", "high_contrast": True, "screen_reader_optimized": True},
    )
    assert pref_resp.status_code == 200
    assert pref_resp.json()["screen_reader_optimized"] is True

    eval_resp = client.get("/api/v1/evaluation/metrics", headers=headers)
    assert eval_resp.status_code == 200
    assert eval_resp.json()["total_intents_processed"] >= 3


def test_websocket_realtime_morph_stream(client):
    headers, token, _email = _register_and_headers(client, "ws")
    assert headers  # session active

    with client.websocket_connect(f"/api/v1/workspace/ws?token={token}") as ws:
        hello = ws.receive_json()
        assert hello["type"] == "connected"

        ws.send_json(
            {
                "type": "morph",
                "payload": {
                    "objective": "Show overdue tasks and prioritize what needs immediate attention.",
                    "device_context": {"device_type": "desktop", "screen_width": 1440, "screen_height": 900},
                },
            }
        )

        stages = []
        ready_msg = None
        while True:
            msg = ws.receive_json()
            if msg["type"] == "morph_progress":
                stages.append(msg["stage"])
            elif msg["type"] == "workspace_ready":
                ready_msg = msg
                break

        assert len(stages) == 6
        assert stages[0] == "Analysing intent"
        assert stages[-1] == "Finalizing interface"
        assert ready_msg["workspace"]["intent_category"] == "project_management"


def test_gemini_chat_persistence_and_ui_commands(client):
    headers, _token, _email = _register_and_headers(client, "chat")

    current_resp = client.get("/api/v1/workspace/current", headers=headers)
    assert current_resp.status_code == 200
    ws_id = current_resp.json()["id"]

    # Send conversational query with filter/layout cue
    chat_resp = client.post(
        f"/api/v1/chat/{ws_id}",
        headers=headers,
        json={
            "message": "Switch to split focus layout",
            "model": "gemini-4-hydrogen",
            "focused_context": {"key": "domain", "value": "Payments"},
        },
    )
    assert chat_resp.status_code == 200, chat_resp.text
    payload = chat_resp.json()
    assert payload["user_message"]["role"] == "user"
    assert payload["assistant_message"]["role"] == "assistant"
    assert any(cmd["action"] == "layout" and cmd["layout_mode"] == "split_focus" for cmd in payload["ui_commands"])
    assert payload["workspace"] is not None
    assert payload["workspace"]["layout_mode"] == "split_focus"

    # Thread persists on GET
    thread_resp = client.get(f"/api/v1/chat/{ws_id}", headers=headers)
    assert thread_resp.status_code == 200
    assert len(thread_resp.json()) == 2

    # TTS endpoint returns clean browser fallback when no cloud key configured
    tts_resp = client.post(
        f"/api/v1/chat/{ws_id}/tts",
        headers=headers,
        json={"text": "Workspace SLA is 99.41 percent."},
    )
    assert tts_resp.status_code == 200
    assert tts_resp.json()["mode"] in ("gemini_tts", "browser_fallback")

    # Delete clears thread
    del_resp = client.delete(f"/api/v1/chat/{ws_id}", headers=headers)
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted_count"] == 2


def test_custom_csv_dataset_upload_and_profiling(client):
    headers, _token, _email = _register_and_headers(client, "csv")

    csv_body = (
        "id,region,revenue,deals,status\n"
        "C-1,EMEA,14500,12,positive\n"
        "C-2,APAC,22800,19,positive\n"
        "C-3,NA,9200,7,attention\n"
    )
    resp = client.post(
        "/api/v1/workspace/upload-dataset",
        headers=headers,
        data={"objective": "Analyze uploaded commercial CSV dataset"},
        files={"file": ("quarterly_upload.csv", csv_body.encode("utf-8"), "text/csv")},
    )
    assert resp.status_code == 200, resp.text
    ws = resp.json()
    snapshot = ws["config"]["dataset_snapshot"]
    assert snapshot["is_custom_dataset"] is True
    assert snapshot["source_filename"] == "quarterly_upload.csv"
    assert len(snapshot["records"]) == 3
    assert len(snapshot["custom_bar"]) == 3
    assert len(snapshot["kpis"]) >= 3

    act_resp = client.post(
        f"/api/v1/workspace/{ws['id']}/action",
        headers=headers,
        json={"action_id": "flag_top_outlier"},
    )
    assert act_resp.status_code == 200
    assert act_resp.json()["workspace"]["config"]["dataset_snapshot"]["records"][0]["status"] == "attention"


def test_gemini_chat_sse_stream_and_url_fetcher_safety(client):
    headers, _token, _email = _register_and_headers(client, "stream")

    ws_id = client.get("/api/v1/workspace/current", headers=headers).json()["id"]

    # Stream endpoint emits incremental delta events and done payload
    stream_resp = client.post(
        f"/api/v1/chat/{ws_id}/stream",
        headers=headers,
        json={"message": "Summarize the active workspace signals", "model": "gemini-4-hydrogen"},
    )
    assert stream_resp.status_code == 200
    assert "text/event-stream" in stream_resp.headers["content-type"]
    body = stream_resp.text
    assert '"type": "delta"' in body
    assert '"type": "done"' in body

    persisted_thread = client.get(f"/api/v1/chat/{ws_id}", headers=headers)
    assert persisted_thread.status_code == 200
    assert len(persisted_thread.json()) == 2

    # SSRF safety guard rejects loopback / local URLs
    bad_url = client.post(
        "/api/v1/workspace/fetch-url",
        headers=headers,
        json={"url": "http://127.0.0.1:8000/api/v1/health"},
    )
    assert bad_url.status_code == 400


