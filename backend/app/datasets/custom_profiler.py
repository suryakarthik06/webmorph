from __future__ import annotations

import csv
import io
import ipaddress
import json
import socket
import uuid
from collections import Counter, defaultdict
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException, status


MAX_UPLOAD_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_STORED_RECORDS = 200


def _coerce_value(raw: Any) -> Any:
    if raw is None:
        return ""
    if isinstance(raw, (int, float, bool)):
        return raw
    text = str(raw).strip()
    if text == "":
        return ""
    cleaned = text.replace(",", "")
    if cleaned.startswith("$"):
        cleaned = cleaned[1:]
    try:
        if "." in cleaned:
            return round(float(cleaned), 3)
        return int(cleaned)
    except ValueError:
        return text


def _detect_columns(records: List[Dict[str, Any]]) -> Tuple[List[str], List[str], List[str]]:
    all_keys: List[str] = []
    seen = set()
    for row in records[:50]:
        for k in row.keys():
            key_s = str(k).strip()
            if key_s and key_s not in seen:
                seen.add(key_s)
                all_keys.append(key_s)

    numeric_cols: List[str] = []
    text_cols: List[str] = []
    for key in all_keys:
        vals = [row.get(key) for row in records[:60] if row.get(key) not in (None, "")]
        if not vals:
            continue
        num_hits = sum(1 for v in vals if isinstance(v, (int, float)) and not isinstance(v, bool))
        if num_hits >= max(1, int(len(vals) * 0.65)):
            numeric_cols.append(key)
        else:
            text_cols.append(key)

    return all_keys, numeric_cols, text_cols


def build_profiled_dataset(filename: str, raw_bytes: bytes) -> Dict[str, Any]:
    """Parse an uploaded CSV or JSON dataset and auto-profile KPIs, charts, filters, and insights."""
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Dataset file exceeds 2 MB limit.",
        )

    lower_name = (filename or "dataset.csv").lower()
    raw_rows: List[Dict[str, Any]] = []

    try:
        decoded = raw_bytes.decode("utf-8-sig")
        if lower_name.endswith(".json"):
            parsed = json.loads(decoded)
            if isinstance(parsed, list):
                raw_rows = [r for r in parsed if isinstance(r, dict)]
            elif isinstance(parsed, dict):
                for candidate_key in ("records", "data", "rows", "items"):
                    if isinstance(parsed.get(candidate_key), list):
                        raw_rows = [r for r in parsed[candidate_key] if isinstance(r, dict)]
                        break
        else:
            reader = csv.DictReader(io.StringIO(decoded))
            for row in reader:
                if any(str(v or "").strip() for v in row.values()):
                    raw_rows.append(dict(row))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unable to parse dataset file '{filename}': {exc}",
        ) from exc

    if not raw_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file contains zero structured rows.",
        )

    trimmed_rows = raw_rows[:MAX_STORED_RECORDS]
    normalized_records: List[Dict[str, Any]] = []
    for idx, row in enumerate(trimmed_rows, start=1):
        norm = {str(k).strip(): _coerce_value(v) for k, v in row.items() if str(k).strip()}
        if "id" not in norm:
            norm["id"] = f"ROW-{idx:03d}"
        normalized_records.append(norm)

    all_keys, numeric_cols, text_cols = _detect_columns(normalized_records)

    cat_col: Optional[str] = None
    for candidate in text_cols:
        if candidate.lower() in ("id",):
            continue
        uniq = {str(r.get(candidate, "")) for r in normalized_records if r.get(candidate) not in ("", None)}
        if 1 <= len(uniq) <= 20:
            cat_col = candidate
            break
    if cat_col is None and text_cols:
        non_id_text = [c for c in text_cols if c.lower() != "id"]
        cat_col = non_id_text[0] if non_id_text else text_cols[0]

    seq_col = next(
        (c for c in text_cols if any(tok in c.lower() for tok in ("date", "time", "month", "week", "day", "period", "name", "label"))),
        cat_col or (all_keys[0] if all_keys else "id"),
    )
    primary_num = numeric_cols[0] if numeric_cols else None
    secondary_num = numeric_cols[1] if len(numeric_cols) > 1 else None

    # Bar & Pie aggregation
    custom_bar: List[Dict[str, Any]] = []
    custom_pie: List[Dict[str, Any]] = []

    if cat_col:
        grouped_sums: Dict[str, float] = defaultdict(float)
        grouped_counts: Counter[str] = Counter()
        for r in normalized_records:
            label = str(r.get(cat_col) or "Unknown")[:28]
            grouped_counts[label] += 1
            if primary_num and isinstance(r.get(primary_num), (int, float)):
                grouped_sums[label] += float(r[primary_num])

        sorted_cats = sorted(
            grouped_counts.keys(),
            key=lambda k: grouped_sums[k] if primary_num else grouped_counts[k],
            reverse=True,
        )[:8]

        for label in sorted_cats:
            bar_entry: Dict[str, Any] = {
                "category": label,
                "count": grouped_counts[label],
            }
            if primary_num:
                bar_entry["metric"] = round(grouped_sums[label], 2)
            custom_bar.append(bar_entry)

        for label in sorted_cats[:6]:
            custom_pie.append(
                {
                    "name": label,
                    "value": round(grouped_sums[label], 2) if primary_num else grouped_counts[label],
                }
            )
    else:
        for idx, r in enumerate(normalized_records[:8], start=1):
            val = float(r[primary_num]) if (primary_num and isinstance(r.get(primary_num), (int, float))) else float(idx)
            custom_bar.append({"category": str(r.get("id", f"Row {idx}")), "metric": val, "count": 1})
            if idx <= 6:
                custom_pie.append({"name": str(r.get("id", f"Row {idx}")), "value": val})

    # Trend series
    custom_trend: List[Dict[str, Any]] = []
    for idx, r in enumerate(normalized_records[:14], start=1):
        point: Dict[str, Any] = {"step": str(r.get(seq_col) or f"#{idx}")[:16]}
        if primary_num:
            v1 = r.get(primary_num)
            point["primary"] = float(v1) if isinstance(v1, (int, float)) else 0.0
        else:
            point["primary"] = float(idx)
        if secondary_num:
            v2 = r.get(secondary_num)
            point["secondary"] = float(v2) if isinstance(v2, (int, float)) else 0.0
        custom_trend.append(point)

    # Dynamic KPIs
    kpis: List[Dict[str, Any]] = [
        {
            "id": "kpi-custom-rows",
            "label": "Total Records Imported",
            "value": str(len(raw_rows)),
            "delta": f"{len(all_keys)} schema columns",
            "status": "positive",
            "subtitle": f"Source: {filename}",
        }
    ]
    if primary_num:
        num_vals = [float(r[primary_num]) for r in normalized_records if isinstance(r.get(primary_num), (int, float))]
        total_v = sum(num_vals)
        avg_v = total_v / max(1, len(num_vals))
        max_v = max(num_vals) if num_vals else 0.0
        kpis.append(
            {
                "id": "kpi-custom-total",
                "label": f"Total {primary_num.replace('_', ' ').title()}",
                "value": f"{total_v:,.1f}",
                "delta": f"Avg {avg_v:,.1f} / row",
                "status": "info",
                "subtitle": f"Peak observed: {max_v:,.1f}",
            }
        )
    if custom_bar:
        top_seg = custom_bar[0]
        kpis.append(
            {
                "id": "kpi-custom-segment",
                "label": f"Leading {cat_col.replace('_', ' ').title() if cat_col else 'Segment'}",
                "value": str(top_seg["category"]),
                "delta": f"{top_seg['count']} matching rows",
                "status": "positive",
                "subtitle": "Highest frequency/magnitude cohort",
            }
        )
    status_col = next(
        (c for c in text_cols if any(tok in c.lower() for tok in ("status", "severity", "priority", "state", "risk"))),
        None,
    )
    if status_col:
        flagged = sum(
            1
            for r in normalized_records
            if any(w in str(r.get(status_col, "")).lower() for w in ("fail", "crit", "high", "overdue", "alert", "error", "risk"))
        )
        kpis.append(
            {
                "id": "kpi-custom-risk",
                "label": "Flagged Attention Items",
                "value": str(flagged),
                "delta": f"Across '{status_col}'",
                "status": "critical" if flagged > 0 else "positive",
                "subtitle": "Rows matching warning/critical states",
            }
        )
    elif secondary_num:
        sec_vals = [float(r[secondary_num]) for r in normalized_records if isinstance(r.get(secondary_num), (int, float))]
        kpis.append(
            {
                "id": "kpi-custom-secondary",
                "label": f"Avg {secondary_num.replace('_', ' ').title()}",
                "value": f"{(sum(sec_vals) / max(1, len(sec_vals))):,.1f}",
                "delta": f"{len(sec_vals)} numeric samples",
                "status": "info",
                "subtitle": "Secondary dataset measure",
            }
        )

    filters: Dict[str, List[str]] = {}
    for col in text_cols[:3]:
        if col.lower() == "id":
            continue
        uniq = sorted({str(r.get(col, "")) for r in normalized_records if str(r.get(col, "")).strip()})
        if 2 <= len(uniq) <= 12:
            filters[col] = ["All", *uniq]

    table_columns = []
    for col in all_keys[:6]:
        col_def: Dict[str, Any] = {
            "key": col,
            "label": col.replace("_", " ").title(),
        }
        if status_col and col == status_col:
            col_def["format"] = "badge"
        table_columns.append(col_def)

    insights = [
        {
            "id": "INS-CUSTOM-1",
            "title": f"Auto-Profiled Schema: {filename}",
            "summary": (
                f"Detected {len(raw_rows)} rows ({len(numeric_cols)} numeric metrics, {len(text_cols)} categorical fields). "
                + (f"Leading segment is '{custom_bar[0]['category']}'." if custom_bar else "")
            ).strip(),
            "confidence": "100% deterministic schema",
            "impact": f"Primary metric: {primary_num or 'row count'}",
            "severity": "info",
        }
    ]

    return {
        "dataset_key": f"custom_{uuid.uuid4().hex[:8]}",
        "is_custom_dataset": True,
        "source_filename": filename,
        "domain_label": f"Uploaded Dataset ({filename})",
        "schema_meta": {
            "category_col": cat_col,
            "primary_metric": primary_num,
            "secondary_metric": secondary_num,
            "seq_col": seq_col,
            "table_columns": table_columns,
        },
        "kpis": kpis,
        "custom_bar": custom_bar,
        "custom_pie": custom_pie,
        "custom_trend": custom_trend,
        "records": normalized_records,
        "filters": filters,
        "insights": insights,
        "actions": [
            {
                "id": "flag_top_outlier",
                "label": "Flag Top Record for Review",
                "description": "Marks the top row in the table with priority status 'attention'.",
                "variant": "primary",
                "impact": "1 row flagged",
                "executed": False,
            },
            {
                "id": "mark_custom_reviewed",
                "label": "Mark Dataset Audited",
                "description": "Logs dataset quality verification into workspace audit trail.",
                "variant": "secondary",
                "impact": "Audit complete",
                "executed": False,
            },
        ],
    }


def _validate_external_http_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only valid http:// or https:// JSON API URLs are permitted.",
        )
    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "0.0.0.0", "::1", "metadata.google.internal"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Private or metadata hostnames cannot be fetched.",
        )
    try:
        resolved = socket.getaddrinfo(host, None)
        for item in resolved:
            ip = ipaddress.ip_address(item[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Private or internal IP addresses are blocked.",
                )
    except HTTPException:
        raise
    except socket.gaierror:
        pass
    return parsed.geturl()


async def fetch_and_profile_url(url: str) -> Dict[str, Any]:
    """Fetch a public REST JSON/CSV endpoint safely and auto-profile it for WebMorph."""
    safe_url = _validate_external_http_url(url)
    host = urlparse(safe_url).hostname or "remote-api"
    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=False) as client:
            resp = await client.get(safe_url, headers={"Accept": "application/json, text/csv"})
            resp.raise_for_status()
            if len(resp.content) > MAX_UPLOAD_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail="Remote payload exceeds 2 MB limit.",
                )
            content_type = resp.headers.get("content-type", "").lower()
            ext = "csv" if "csv" in content_type or safe_url.lower().endswith(".csv") else "json"
            profiled = build_profiled_dataset(f"{host}.{ext}", resp.content)
            profiled["source_url"] = safe_url
            return profiled
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to fetch external endpoint: {exc}",
        ) from exc
