"""The Vercel entry point serves a working copy of the committed demo data."""

import importlib.util
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient

from app.seed import DEMO_PASSWORD

ROOT = Path(__file__).resolve().parents[2]


def test_demo_site_starts_from_the_committed_data_and_leaves_it_unchanged(tmp_path, monkeypatch):
    # Arrange
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    committed = ROOT / "backend" / "demo" / "farooq.db"
    before = committed.read_bytes()
    spec = importlib.util.spec_from_file_location("vercel_entry", ROOT / "api" / "index.py")
    entry = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(entry)
    client = TestClient(entry.app, base_url="https://testserver")

    # Act
    details = {"email": "pharmacist@example.com", "password": DEMO_PASSWORD}
    signed_in = client.post("/api/auth/sign-in", json=details)
    queue = client.get("/api/pharmacist/orders").json()["items"]
    file = client.get("/api/prescriptions/2/file")

    # Assert
    assert signed_in.status_code == 200
    assert "secure" in signed_in.headers["set-cookie"].lower()
    assert len(queue) == 2
    assert file.status_code == 200
    assert committed.read_bytes() == before
    entry.app.state.session_factory.kw["bind"].dispose()
