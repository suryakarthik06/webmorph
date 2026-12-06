from __future__ import annotations

from fastapi import APIRouter

from app.core.config import get_settings
from app.intent.llm_provider import SUPPORTED_GEMINI_MODELS, ProviderIndependentLLM
from app.ui_generation.registry import list_registry_metadata

router = APIRouter(tags=["Health & System"])


@router.get("/health")
def health_check():
    settings = get_settings()
    return {
        "status": "healthy",
        "app": settings.app_name,
        "environment": settings.app_env,
        "database_backend": "sqlite" if settings.is_sqlite else "postgresql",
    }


@router.get("/ai-status")
def ai_status():
    llm = ProviderIndependentLLM()
    status = llm.get_status()
    return {
        "configured_provider": status.configured_provider,
        "active_mode": status.active_mode,
        "model": status.model,
        "has_api_key": status.has_api_key,
        "status_message": status.status_message,
        "supported_providers": ["deterministic", "openai", "anthropic", "gemini", "ollama"],
        "available_gemini_models": SUPPORTED_GEMINI_MODELS,
    }


@router.get("/registry")
def get_component_registry():
    return {
        "count": len(list_registry_metadata()),
        "components": list_registry_metadata(),
    }
