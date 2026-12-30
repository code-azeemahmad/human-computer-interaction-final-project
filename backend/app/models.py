"""Database tables. Money is stored in whole paisa."""

from datetime import UTC, datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator


def now() -> datetime:
    return datetime.now(UTC)


class UtcDateTime(TypeDecorator):
    """SQLite drops the time zone, so put UTC back when reading."""

    impl = DateTime
    cache_ok = True

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=UTC) if value else None


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str]
    role: Mapped[str] = mapped_column(default="customer")

    __table_args__ = (CheckConstraint("role IN ('customer', 'pharmacist')"),)


class Session(Base):
    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime)
    user: Mapped[User] = relationship()


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str] = mapped_column(index=True)
    strength: Mapped[str]
    form: Mapped[str]
    category: Mapped[str] = mapped_column(index=True)
    pack_label: Mapped[str]
    price_paisa: Mapped[int]
    stock: Mapped[int]
    max_per_order: Mapped[int] = mapped_column(default=5)
    needs_prescription: Mapped[bool] = mapped_column(default=False)

    __table_args__ = (CheckConstraint("stock >= 0"), CheckConstraint("price_paisa > 0"))


class Prescription(Base):
    __tablename__ = "prescriptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    stored_name: Mapped[str]
    original_name: Mapped[str] = mapped_column(String(120))
    media_type: Mapped[str]


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[str] = mapped_column(index=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
    name: Mapped[str]
    phone: Mapped[str]
    address: Mapped[str]
    area: Mapped[str]
    subtotal_paisa: Mapped[int]
    delivery_paisa: Mapped[int]
    # Unique, so one uploaded prescription can support only one order.
    prescription_id: Mapped[int | None] = mapped_column(ForeignKey("prescriptions.id"), unique=True)

    user: Mapped[User] = relationship()
    prescription: Mapped[Prescription | None] = relationship()
    items: Mapped[list["OrderItem"]] = relationship(order_by="OrderItem.id")
    events: Mapped[list["OrderEvent"]] = relationship(order_by="OrderEvent.id")

    @property
    def number(self) -> str:
        return f"FP-{1000 + self.id}"

    @property
    def total_paisa(self) -> int:
        return self.subtotal_paisa + self.delivery_paisa

    @property
    def customer_name(self) -> str:
        return self.user.name


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id"))
    quantity: Mapped[int]
    # The price on the day of the order, so later price changes do not alter history.
    price_paisa: Mapped[int]
    medicine: Mapped[Medicine] = relationship()


class OrderEvent(Base):
    __tablename__ = "order_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    status: Mapped[str]
    note: Mapped[str | None]
    at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
