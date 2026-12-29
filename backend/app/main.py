"""Application entry point: `uv run uvicorn --factory app.main:create_app`."""

from fastapi import FastAPI

from app.config import Settings
from app.db import create_session_factory
from app.errors import add_error_handlers
from app.routers import auth, medicines, orders, pharmacist
from app.security import SignInLimiter


def create_app(settings: Settings | None = None) -> FastAPI:
    application = FastAPI(title="Gentian Pharmacy API", version="1.0.0")
    application.state.settings = settings or Settings()
    application.state.session_factory = create_session_factory(
        application.state.settings.database_url
    )
    application.state.sign_in_limiter = SignInLimiter()
    add_error_handlers(application)
    for module in (auth, medicines, orders, pharmacist):
        application.include_router(module.router)

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application
