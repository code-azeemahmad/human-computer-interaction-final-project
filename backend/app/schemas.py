"""What the API accepts and returns."""

import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

from app.config import MAX_CART_LINES

EMAIL_PATTERN = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
PHONE_PATTERN = re.compile(r"03\d{9}")


def _text(message: str, longest: int):
    def validate(value: str) -> str:
        cleaned = " ".join(value.split())
        if not cleaned:
            raise ValueError(message)
        if len(cleaned) > longest:
            raise ValueError(f"Use {longest} characters or fewer.")
        return cleaned

    return AfterValidator(validate)


def _email(value: str) -> str:
    cleaned = value.strip().lower()
    if len(cleaned) > 254 or not EMAIL_PATTERN.fullmatch(cleaned):
        raise ValueError("Enter an email address like name@example.com.")
    return cleaned


def _password(value: str) -> str:
    if not 8 <= len(value) <= 128:
        raise ValueError("Use 8 to 128 characters.")
    return value


def _phone(value: str) -> str:
    cleaned = re.sub(r"[\s-]", "", value)
    if not PHONE_PATTERN.fullmatch(cleaned):
        raise ValueError("Enter an 11-digit mobile number that starts with 03.")
    return cleaned


Email = Annotated[str, AfterValidator(_email)]


class RegisterIn(BaseModel):
    name: Annotated[str, _text("Enter your name.", 80)]
    email: Email
    password: Annotated[str, AfterValidator(_password)]


class SignInIn(BaseModel):
    email: Email
    password: Annotated[str, Field(max_length=128)]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserOut(Out):
    id: int
    name: str
    email: str
    role: str


class UserEnvelope(BaseModel):
    user: UserOut | None


class MedicineOut(Out):
    id: int
    slug: str
    name: str
    strength: str
    form: str
    category: str
    pack_label: str
    price_paisa: int
    stock: int
    max_per_order: int
    needs_prescription: bool


class MedicineDetails(MedicineOut):
    other_versions: list[MedicineOut]


class CategoryCount(BaseModel):
    name: str
    count: int


class MedicineList(BaseModel):
    items: list[MedicineOut]
    categories: list[CategoryCount]


class LineIn(BaseModel):
    medicine_id: int
    quantity: Annotated[int, Field(ge=1, le=99)]


class CartIn(BaseModel):
    lines: Annotated[list[LineIn], Field(max_length=MAX_CART_LINES)]

    @model_validator(mode="after")
    def one_line_per_medicine(self):
        if len({line.medicine_id for line in self.lines}) != len(self.lines):
            raise ValueError("Each medicine can be listed once.")
        return self


Problem = Literal["unavailable", "out_of_stock", "not_enough_stock", "over_limit"]


class CartLine(BaseModel):
    medicine_id: int
    quantity: int
    medicine: MedicineOut | None
    line_total_paisa: int
    problem: Problem | None


class CartOut(BaseModel):
    lines: list[CartLine]
    subtotal_paisa: int
    delivery_paisa: int
    total_paisa: int
    needs_prescription: bool
    can_check_out: bool


class Delivery(Out):
    name: Annotated[str, _text("Enter the name for delivery.", 80)]
    phone: Annotated[str, AfterValidator(_phone)]
    address: Annotated[str, _text("Enter the house and street.", 160)]
    area: Annotated[str, _text("Choose an area.", 60)]


class LastDelivery(BaseModel):
    delivery: Delivery | None


class OrderIn(CartIn):
    delivery: Delivery
    prescription_id: int | None = None


class PrescriptionOut(Out):
    id: int
    original_name: str
    media_type: str


class OrderItemOut(Out):
    medicine: MedicineOut
    quantity: int
    price_paisa: int


class OrderEventOut(Out):
    status: str
    note: str | None
    at: datetime


class OrderOut(Out):
    id: int
    number: str
    status: str
    created_at: datetime
    customer_name: str
    name: str
    phone: str
    address: str
    area: str
    subtotal_paisa: int
    delivery_paisa: int
    total_paisa: int
    prescription: PrescriptionOut | None
    items: list[OrderItemOut]
    events: list[OrderEventOut]


class OrderList(BaseModel):
    items: list[OrderOut]


class OrderQueue(OrderList):
    counts: dict[str, int]


class StatusIn(BaseModel):
    to: str
    reason: Annotated[str | None, Field(max_length=300)] = None
