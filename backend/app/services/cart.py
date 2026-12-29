"""Prices a cart from current stock and prices. The browser's prices are never trusted."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import DELIVERY_FEE_PAISA, FREE_DELIVERY_FROM_PAISA
from app.models import Medicine
from app.schemas import CartLine, CartOut, LineIn, MedicineOut, Problem


def _problem(medicine: Medicine | None, quantity: int) -> Problem | None:
    if medicine is None:
        return "unavailable"
    if medicine.stock == 0:
        return "out_of_stock"
    if quantity > medicine.max_per_order:
        return "over_limit"
    if quantity > medicine.stock:
        return "not_enough_stock"
    return None


def _priced_line(line: LineIn, medicine: Medicine | None) -> CartLine:
    return CartLine(
        medicine_id=line.medicine_id,
        quantity=line.quantity,
        medicine=MedicineOut.model_validate(medicine) if medicine else None,
        line_total_paisa=medicine.price_paisa * line.quantity if medicine else 0,
        problem=_problem(medicine, line.quantity),
    )


def check_cart(db: Session, lines: list[LineIn]) -> CartOut:
    wanted = [line.medicine_id for line in lines]
    found = {m.id: m for m in db.scalars(select(Medicine).where(Medicine.id.in_(wanted)))}
    priced = [_priced_line(line, found.get(line.medicine_id)) for line in lines]

    subtotal = sum(line.line_total_paisa for line in priced)
    is_free = subtotal == 0 or subtotal >= FREE_DELIVERY_FROM_PAISA
    delivery = 0 if is_free else DELIVERY_FEE_PAISA
    return CartOut(
        lines=priced,
        subtotal_paisa=subtotal,
        delivery_paisa=delivery,
        total_paisa=subtotal + delivery,
        needs_prescription=any(m.needs_prescription for m in found.values()),
        can_check_out=bool(priced) and all(line.problem is None for line in priced),
    )
