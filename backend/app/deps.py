"""Who is making the request."""

from typing import Annotated

from fastapi import Depends, Request

from app.config import SESSION_COOKIE
from app.db import Db
from app.errors import AppError
from app.models import Session, User, now
from app.security import hash_token


def optional_user(request: Request, db: Db) -> User | None:
    token = request.cookies.get(SESSION_COOKIE)
    session = db.get(Session, hash_token(token)) if token else None
    if session is None or session.expires_at <= now():
        return None
    return session.user


MaybeUser = Annotated[User | None, Depends(optional_user)]


def signed_in_user(user: MaybeUser) -> User:
    if user is None:
        raise AppError(401, "SIGN_IN_NEEDED", "Sign in to continue.")
    return user


SignedIn = Annotated[User, Depends(signed_in_user)]


def _require_role(user: User, role: str) -> User:
    if user.role != role:
        raise AppError(403, "NOT_ALLOWED", f"This is only for {role} accounts.")
    return user


def customer(user: SignedIn) -> User:
    return _require_role(user, "customer")


def pharmacist(user: SignedIn) -> User:
    return _require_role(user, "pharmacist")


Customer = Annotated[User, Depends(customer)]
Pharmacist = Annotated[User, Depends(pharmacist)]
