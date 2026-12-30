"""Vercel entry point. The demo data in backend/demo is read-only there, so work on a copy.

The copy lives as long as the server does. After that, the demo data starts again.
"""

import shutil
import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

DEMO_DIR = BACKEND_DIR / "demo"
WORK_DIR = Path(tempfile.gettempdir()) / "farooq-demo"

if not (WORK_DIR / "farooq.db").exists():
    shutil.copytree(DEMO_DIR, WORK_DIR, dirs_exist_ok=True)

app = create_app(
    Settings(
        database_url=f"sqlite:///{WORK_DIR / 'farooq.db'}",
        upload_dir=WORK_DIR / "prescriptions",
        secure_cookie=True,
    )
)
