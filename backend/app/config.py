"""Settings. Every value has a safe default for running the project locally."""

import os
from dataclasses import dataclass, field
from datetime import timedelta
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"

SESSION_COOKIE = "session"
SESSION_LENGTH = timedelta(days=7)
MAX_FAILED_SIGN_INS = 5
SIGN_IN_WINDOW = timedelta(minutes=15)

DELIVERY_FEE_PAISA = 15_000
FREE_DELIVERY_FROM_PAISA = 200_000
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
# The file plus the form data around it.
MAX_REQUEST_BYTES = MAX_UPLOAD_BYTES + 64 * 1024
MAX_CART_LINES = 30


def _database_url() -> str:
    return os.environ.get("GENTIAN_DATABASE_URL", f"sqlite:///{DATA_DIR / 'gentian.db'}")


def _upload_dir() -> Path:
    return Path(os.environ.get("GENTIAN_UPLOAD_DIR", DATA_DIR / "prescriptions"))


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=_database_url)
    upload_dir: Path = field(default_factory=_upload_dir)
    # Turn on when the site is served over HTTPS.
    secure_cookie: bool = field(
        default_factory=lambda: os.environ.get("GENTIAN_SECURE_COOKIE", "0") == "1"
    )
