"""Application entry point: `uv run uvicorn --factory app.main:create_app`."""

from fastapi import FastAPI, Request

from app.config import MAX_REQUEST_BYTES, Settings
from app.db import create_session_factory
from app.errors import add_error_handlers, error_response
from app.routers import auth, medicines, orders, pharmacist
from app.security import SignInLimiter


async def refuse_large_requests(request: Request, call_next):
    """Answer before the body is read, so nobody can fill the disk without signing in."""
    if "transfer-encoding" in request.headers:
        return error_response(411, "LENGTH_NEEDED", "Send the size of the request.", {})
    length = request.headers.get("content-length", "0")
    if not length.isdigit() or int(length) > MAX_REQUEST_BYTES:
        message = "This file is over 5 MB. Choose a smaller one."
        return error_response(413, "FILE_TOO_LARGE", message, {})
    return await call_next(request)


def create_app(settings: Settings | None = None) -> FastAPI:
    application = FastAPI(title="Gentian Pharmacy API", version="1.0.0")
    application.state.settings = settings or Settings()
    application.state.session_factory = create_session_factory(
        application.state.settings.database_url
    )
    application.state.sign_in_limiter = SignInLimiter()
    add_error_handlers(application)
    application.middleware("http")(refuse_large_requests)
    for module in (auth, medicines, orders, pharmacist):
        application.include_router(module.router)

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application
