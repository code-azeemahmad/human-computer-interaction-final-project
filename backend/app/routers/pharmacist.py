"""F7: review prescriptions and move orders along."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.db import Db
from app.deps import Pharmacist
from app.errors import not_found
from app.models import Order
from app.schemas import OrderOut, OrderQueue, StatusIn
from app.services.orders import change_status

router = APIRouter(prefix="/api/pharmacist", tags=["F7 prescription review"])


@router.get("/orders", response_model=OrderQueue)
def list_queue(
    user: Pharmacist, db: Db, status: Annotated[str, Query(max_length=30)] = "awaiting_review"
):
    """Oldest first, because that customer has waited longest."""
    orders = db.scalars(select(Order).where(Order.status == status).order_by(Order.id).limit(100))
    counts = db.execute(select(Order.status, func.count()).group_by(Order.status)).all()
    return {"items": orders.all(), "counts": dict(tuple(row) for row in counts)}


@router.post("/orders/{order_id}/status", response_model=OrderOut)
def set_status(order_id: int, data: StatusIn, user: Pharmacist, db: Db):
    order = db.get(Order, order_id)
    if order is None:
        raise not_found("order")
    return change_status(db, order, data.to, "pharmacist", data.reason)
