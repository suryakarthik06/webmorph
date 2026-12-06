from app.api.routes.auth import router as auth_router
from app.api.routes.chat import router as chat_router
from app.api.routes.evaluation import router as evaluation_router
from app.api.routes.feedback import router as feedback_router
from app.api.routes.health import router as health_router
from app.api.routes.preferences import router as preferences_router
from app.api.routes.workspace import router as workspace_router

__all__ = [
    "health_router",
    "auth_router",
    "preferences_router",
    "workspace_router",
    "feedback_router",
    "evaluation_router",
    "chat_router",
]
