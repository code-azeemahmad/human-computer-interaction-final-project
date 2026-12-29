"""F6: create an account, sign in and sign out."""

import secrets

from fastapi import APIRouter, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.config import SESSION_COOKIE, SESSION_LENGTH
from app.db import Db
from app.deps import MaybeUser
from app.errors import AppError
from app.models import Session, User, now
from app.schemas import RegisterIn, SignInIn, UserEnvelope
from app.security import hash_password, hash_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["F6 account access"])


def _start_session(request: Request, response: Response, db: Db, user: User) -> None:
    token = secrets.token_urlsafe(32)
    db.execute(delete(Session).where(Session.expires_at <= now()))
    db.add(
        Session(token_hash=hash_token(token), user_id=user.id, expires_at=now() + SESSION_LENGTH)
    )
    db.commit()
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(SESSION_LENGTH.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=request.app.state.settings.secure_cookie,
    )


@router.post("/register", status_code=201, response_model=UserEnvelope)
def register(data: RegisterIn, request: Request, response: Response, db: Db):
    user = User(name=data.name, email=data.email, password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        message = "This email already has an account. Sign in instead."
        raise AppError(409, "EMAIL_USED", message, {"email": message}) from error
    _start_session(request, response, db, user)
    return {"user": user}


@router.post("/sign-in", response_model=UserEnvelope)
def sign_in(data: SignInIn, request: Request, response: Response, db: Db):
    limiter = request.app.state.sign_in_limiter
    host = request.client.host if request.client else "unknown"
    key = f"{host}|{data.email}"
    limiter.check(key)

    user = db.scalar(select(User).where(User.email == data.email))
    if not verify_password(user.password_hash if user else None, data.password):
        limiter.record_failure(key)
        raise AppError(401, "WRONG_DETAILS", "The email or password is not correct.")
    limiter.clear(key)
    _start_session(request, response, db, user)
    return {"user": user}


@router.post("/sign-out", status_code=204)
def sign_out(request: Request, response: Response, db: Db) -> None:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        db.execute(delete(Session).where(Session.token_hash == hash_token(token)))
        db.commit()
    response.delete_cookie(SESSION_COOKIE)


@router.get("/me", response_model=UserEnvelope)
def me(user: MaybeUser):
    return {"user": user}
