"""One error shape for the whole API: {"error": {"code", "message", "fields"}}."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

logger = logging.getLogger("gentian")


class AppError(Exception):
    def __init__(
        self, status: int, code: str, message: str, fields: dict[str, str] | None = None
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.fields = fields or {}


def not_found(what: str) -> AppError:
    return AppError(404, "NOT_FOUND", f"We could not find that {what}.")


def error_response(status: int, code: str, message: str, fields: dict[str, str]) -> JSONResponse:
    body = {"error": {"code": code, "message": message, "fields": fields}}
    return JSONResponse(body, status_code=status)


def _field_errors(error: RequestValidationError) -> dict[str, str]:
    """Map each bad field to one message. Validators raise ValueError with user-ready text."""
    fields: dict[str, str] = {}
    for item in error.errors():
        name = str(item["loc"][-1])
        cause = item.get("ctx", {}).get("error")
        fields.setdefault(name, str(cause) if cause else "Check this field.")
    return fields


def add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, error: AppError) -> JSONResponse:
        return error_response(error.status, error.code, error.message, error.fields)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_: Request, error: RequestValidationError) -> JSONResponse:
        return error_response(422, "INVALID", "Some details need fixing.", _field_errors(error))

    @app.exception_handler(HTTPException)
    async def handle_http(_: Request, error: HTTPException) -> JSONResponse:
        return error_response(error.status_code, "HTTP_ERROR", str(error.detail), {})

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, error: Exception) -> JSONResponse:
        logger.error("Unexpected error on %s", request.url.path, exc_info=error)
        message = "Something went wrong on our side. Try again in a moment."
        return error_response(500, "SERVER_ERROR", message, {})
