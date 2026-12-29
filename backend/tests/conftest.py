"""Shared fixtures: a fresh database, upload folder and client for every test."""

from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient

from app import security
from app.config import Settings
from app.main import create_app
from app.models import Medicine, User
from app.security import hash_password

# Same algorithm with the lowest cost. The real cost makes every sign-in take about a second.
security._hasher = PasswordHasher(time_cost=1, memory_cost=8, parallelism=1)

PASSWORD = "correct-horse-9"
PASSWORD_HASH = hash_password(PASSWORD)
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64
DELIVERY = {
    "name": "Ayesha Khan",
    "phone": "03001234567",
    "address": "House 12, Street 4",
    "area": "Model Town",
}


@pytest.fixture
def app(tmp_path: Path):
    settings = Settings(database_url=f"sqlite:///{tmp_path}/test.db", upload_dir=tmp_path / "up")
    application = create_app(settings)
    with application.state.session_factory() as db:
        db.add_all(
            [
                User(name="Ayesha", email="ayesha@example.com", password_hash=PASSWORD_HASH),
                User(name="Omar", email="omar@example.com", password_hash=PASSWORD_HASH),
                User(
                    name="Dr Sana",
                    email="sana@example.com",
                    password_hash=PASSWORD_HASH,
                    role="pharmacist",
                ),
                make_medicine("paracetamol-500", "Paracetamol", 3000, stock=10),
                make_medicine(
                    "paracetamol-120",
                    "Paracetamol",
                    9000,
                    stock=5,
                    strength="120 mg / 5 ml",
                    form="Syrup",
                ),
                make_medicine(
                    "amoxicillin-500",
                    "Amoxicillin",
                    30000,
                    stock=4,
                    category="Antibiotics",
                    needs_prescription=True,
                ),
                make_medicine("cetirizine-10", "Cetirizine", 8000, stock=0, category="Allergy"),
            ]
        )
        db.commit()
    yield application
    application.state.session_factory.kw["bind"].dispose()


def make_medicine(slug: str, name: str, price: int, **extra) -> Medicine:
    values = {
        "strength": "500 mg",
        "form": "Tablet",
        "category": "Pain and fever",
        "pack_label": "20 tablets",
        "max_per_order": 5,
        **extra,
    }
    return Medicine(slug=slug, name=name, price_paisa=price, **values)


@pytest.fixture
def client(app) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def sign_in(app) -> Callable[[str], TestClient]:
    """Return a client that is signed in as the named user."""

    def _sign_in(name: str) -> TestClient:
        test_client = TestClient(app)
        response = test_client.post(
            "/api/auth/sign-in", json={"email": f"{name}@example.com", "password": PASSWORD}
        )
        assert response.status_code == 200, response.text
        return test_client

    return _sign_in


@pytest.fixture
def ids(client) -> dict[str, int]:
    return {item["slug"]: item["id"] for item in client.get("/api/medicines").json()["items"]}


def upload(client: TestClient, content: bytes = PNG, name: str = "rx.png"):
    return client.post("/api/prescriptions", files={"file": (name, content, "image/png")})


def place(client: TestClient, medicine_id: int, quantity: int = 1, **extra):
    body = {
        "lines": [{"medicine_id": medicine_id, "quantity": quantity}],
        "delivery": DELIVERY,
        **extra,
    }
    return client.post("/api/orders", json=body)
