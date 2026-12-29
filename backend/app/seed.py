"""Creates demo data: `uv run python -m app.seed`. Add --reset to start again."""

import shutil
import sys
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.db import create_session_factory
from app.medicines_data import sample_medicines
from app.models import Base, Medicine, Order, OrderEvent, OrderItem, Prescription, User, now
from app.schemas import LineIn
from app.security import hash_password
from app.services.cart import check_cart

DEMO_PASSWORD = "gentian-demo"  # noqa: S105 - public demo login, listed in the README
SAMPLE_PRESCRIPTION = Path(__file__).parent / "sample_data" / "sample-prescription.png"

AYESHA_DELIVERY = {
    "name": "Ayesha Khan",
    "phone": "03001234567",
    "address": "House 12, Street 4, Block C",
    "area": "Model Town",
}
IMRAN_DELIVERY = {
    "name": "Imran Sheikh",
    "phone": "03217654321",
    "address": "Flat 3, Canal View Apartments",
    "area": "Johar Town",
}


def _add_prescription(db: Session, user: User, folder: Path, name: str) -> int:
    folder.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(SAMPLE_PRESCRIPTION, folder / name)
    prescription = Prescription(
        user_id=user.id, stored_name=name, original_name=f"{name}.png", media_type="image/png"
    )
    db.add(prescription)
    db.flush()
    return prescription.id


def _add_order(
    db: Session,
    user: User,
    delivery: dict[str, str],
    basket: dict[str, int],
    steps: tuple[str, ...],
    hours_ago: float,
    prescription_id: int | None = None,
) -> None:
    medicines = {m.slug: m for m in db.scalars(select(Medicine))}
    lines = [LineIn(medicine_id=medicines[slug].id, quantity=n) for slug, n in basket.items()]
    cart = check_cart(db, lines)
    start = now() - timedelta(hours=hours_ago)
    db.add(
        Order(
            user_id=user.id,
            status=steps[-1],
            created_at=start,
            **delivery,
            subtotal_paisa=cart.subtotal_paisa,
            delivery_paisa=cart.delivery_paisa,
            prescription_id=prescription_id,
            items=[
                OrderItem(
                    medicine_id=line.medicine_id,
                    quantity=line.quantity,
                    price_paisa=line.medicine.price_paisa,
                )
                for line in cart.lines
            ],
            events=[
                OrderEvent(status=status, at=start + timedelta(minutes=25 * index))
                for index, status in enumerate(steps)
            ],
        )
    )
    db.flush()


def seed(db: Session, upload_dir: Path) -> None:
    password_hash = hash_password(DEMO_PASSWORD)
    ayesha = User(name="Ayesha Khan", email="ayesha@example.com", password_hash=password_hash)
    imran = User(name="Imran Sheikh", email="imran@example.com", password_hash=password_hash)
    sana = User(
        name="Sana Malik",
        email="pharmacist@example.com",
        password_hash=password_hash,
        role="pharmacist",
    )
    db.add_all([ayesha, imran, sana, *sample_medicines()])
    db.flush()

    delivered = ("confirmed", "out_for_delivery", "delivered")
    on_the_way = ("awaiting_review", "confirmed", "out_for_delivery")
    waiting = ("awaiting_review",)
    first = _add_prescription(db, ayesha, upload_dir, "sample-metformin")
    second = _add_prescription(db, imran, upload_dir, "sample-amoxicillin")
    third = _add_prescription(db, imran, upload_dir, "sample-amlodipine")
    _add_order(db, ayesha, AYESHA_DELIVERY, {"vitamin-c-500-mg-tablet": 1}, delivered, 900)
    _add_order(db, ayesha, AYESHA_DELIVERY, {"metformin-500-mg-tablet": 2}, on_the_way, 26, first)
    _add_order(db, ayesha, AYESHA_DELIVERY, {"paracetamol-500-mg-tablet": 2}, delivered, 12)
    _add_order(
        db,
        imran,
        IMRAN_DELIVERY,
        {"amoxicillin-500-mg-capsule": 1, "paracetamol-500-mg-tablet": 1},
        waiting,
        2,
        second,
    )
    _add_order(db, imran, IMRAN_DELIVERY, {"amlodipine-5-mg-tablet": 1}, waiting, 1, third)
    db.commit()


def main() -> None:
    settings = Settings()
    session_factory = create_session_factory(settings.database_url)
    if "--reset" in sys.argv:
        engine = session_factory.kw["bind"]
        Base.metadata.drop_all(engine)
        Base.metadata.create_all(engine)
    with session_factory() as db:
        if db.scalar(select(User.id).limit(1)):
            print("Demo data is already there. Use --reset to start again.")
            return
        seed(db, settings.upload_dir)
    print(f"Demo data added. Sign in as ayesha@example.com with password {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
