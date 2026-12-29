"""Placing orders and moving them between statuses."""

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import AppError
from app.models import Medicine, Order, OrderEvent, OrderItem, Prescription, User
from app.schemas import CartOut, OrderIn
from app.services.cart import check_cart

# Every allowed move, and who may make it.
MOVES: dict[tuple[str, str], str] = {
    ("awaiting_review", "confirmed"): "pharmacist",
    ("awaiting_review", "rejected"): "pharmacist",
    ("confirmed", "out_for_delivery"): "pharmacist",
    ("out_for_delivery", "delivered"): "pharmacist",
    ("awaiting_review", "cancelled"): "customer",
    ("confirmed", "cancelled"): "customer",
}
RETURNS_STOCK = {"rejected", "cancelled"}


def _cart_problem() -> AppError:
    message = "Your cart changed while you were checking out. Open the cart to fix it."
    return AppError(409, "CART_PROBLEM", message)


def _prescription_error(message: str) -> AppError:
    return AppError(422, "INVALID", "Some details need fixing.", {"prescription": message})


def _usable_prescription(db: Session, user: User, order: OrderIn, cart: CartOut) -> int | None:
    if not cart.needs_prescription:
        return None
    if order.prescription_id is None:
        raise _prescription_error("Add a photo or PDF of your prescription.")
    prescription = db.get(Prescription, order.prescription_id)
    is_used = db.scalar(select(Order.id).where(Order.prescription_id == order.prescription_id))
    if prescription is None or prescription.user_id != user.id or is_used:
        raise _prescription_error("Add the prescription file again.")
    return prescription.id


def _take_stock(db: Session, medicine_id: int, quantity: int) -> None:
    """Reduce stock only if enough is left, in one statement, so two buyers cannot oversell."""
    result = db.execute(
        update(Medicine)
        .where(Medicine.id == medicine_id, Medicine.stock >= quantity)
        .values(stock=Medicine.stock - quantity)
    )
    if result.rowcount != 1:
        raise _cart_problem()


def place_order(db: Session, user: User, data: OrderIn) -> Order:
    cart = check_cart(db, data.lines)
    if not cart.can_check_out:
        raise _cart_problem()
    prescription_id = _usable_prescription(db, user, data, cart)

    for line in cart.lines:
        _take_stock(db, line.medicine_id, line.quantity)
    status = "awaiting_review" if cart.needs_prescription else "confirmed"
    order = Order(
        user_id=user.id,
        status=status,
        **data.delivery.model_dump(),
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
        events=[OrderEvent(status=status)],
    )
    db.add(order)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise _prescription_error("Add the prescription file again.") from error
    return order


def change_status(db: Session, order: Order, to: str, role: str, note: str | None = None) -> Order:
    """The only place where an order's status changes."""
    current = order.status
    if MOVES.get((current, to)) != role:
        raise AppError(409, "STEP_NOT_ALLOWED", "This order can no longer make that change.")
    reason = (note or "").strip() or None
    if to == "rejected" and reason is None:
        message = "Write a reason, so the customer knows what to fix."
        raise AppError(422, "INVALID", "Some details need fixing.", {"reason": message})

    # The old status is part of the condition, so two people cannot both change the order.
    result = db.execute(
        update(Order).where(Order.id == order.id, Order.status == current).values(status=to)
    )
    if result.rowcount != 1:
        db.rollback()
        raise AppError(409, "STEP_NOT_ALLOWED", "Someone else just updated this order.")
    if to in RETURNS_STOCK:
        for item in order.items:
            db.execute(
                update(Medicine)
                .where(Medicine.id == item.medicine_id)
                .values(stock=Medicine.stock + item.quantity)
            )
    db.add(OrderEvent(order_id=order.id, status=to, note=reason))
    db.commit()
    db.expire_all()
    return order
