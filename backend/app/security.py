"""Passwords, session tokens and the sign-in limit."""

import hashlib
import secrets
import threading
import time
from functools import lru_cache

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.config import MAX_FAILED_SIGN_INS, SIGN_IN_WINDOW
from app.errors import AppError

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


@lru_cache(maxsize=1)
def _dummy_hash() -> str:
    return hash_password(secrets.token_urlsafe(16))


def verify_password(password_hash: str | None, password: str) -> bool:
    """Check a password. Without a user, check a dummy so both cases take equal time."""
    try:
        matches = _hasher.verify(password_hash or _dummy_hash(), password)
    except (VerificationError, InvalidHashError):
        return False
    return matches and password_hash is not None


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class SignInLimiter:
    """Counts sign-in attempts per address and email. Kept in memory: one server process."""

    def __init__(self) -> None:
        self._attempts: dict[str, tuple[float, ...]] = {}
        self._lock = threading.Lock()

    def _recent(self, key: str) -> tuple[float, ...]:
        oldest = time.monotonic() - SIGN_IN_WINDOW.total_seconds()
        return tuple(at for at in self._attempts.get(key, ()) if at > oldest)

    def count_attempt(self, key: str) -> None:
        """Count before the slow password check, so attempts sent together all count."""
        with self._lock:
            recent = self._recent(key)
            if len(recent) >= MAX_FAILED_SIGN_INS:
                message = "Too many attempts. Wait 15 minutes, then try again."
                raise AppError(429, "TOO_MANY_ATTEMPTS", message)
            self._attempts[key] = (*recent, time.monotonic())

    def clear(self, key: str) -> None:
        with self._lock:
            self._attempts.pop(key, None)
