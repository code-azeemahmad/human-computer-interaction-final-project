"""F3: check the cart. F4: place an order with a prescription. F5: track and cancel."""

from fastapi import APIRouter, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select

from app.db import Db
from app.deps import Customer, SignedIn
from app.errors import not_found
from app.models import Order, Prescription
from app.schemas import (
    CartIn,
    CartOut,
    LastDelivery,
    OrderIn,
    OrderList,
    OrderOut,
    PrescriptionOut,
)
from app.services.cart import check_cart
from app.services.orders import change_status, place_order
from app.services.uploads import display_name, save_upload

router = APIRouter(prefix="/api", tags=["F3 cart", "F4 checkout", "F5 orders"])


@router.post("/cart/check", response_model=CartOut)
def check(data: CartIn, db: Db):
    return check_cart(db, data.lines)


@router.post("/prescriptions", status_code=201, response_model=PrescriptionOut)
def upload_prescription(file: UploadFile, request: Request, user: Customer, db: Db):
    stored_name, media_type = save_upload(request.app.state.settings.upload_dir, file.file)
    prescription = Prescription(
        user_id=user.id,
        stored_name=stored_name,
        original_name=display_name(file.filename),
        media_type=media_type,
    )
    db.add(prescription)
    db.commit()
    return prescription


@router.get("/prescriptions/{prescription_id}/file", response_class=FileResponse)
def prescription_file(prescription_id: int, request: Request, user: SignedIn, db: Db):
    prescription = db.get(Prescription, prescription_id)
    can_see = prescription and (user.role == "pharmacist" or prescription.user_id == user.id)
    if not can_see:
        raise not_found("prescription")
    return FileResponse(
        request.app.state.settings.upload_dir / prescription.stored_name,
        media_type=prescription.media_type,
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"},
    )


def _own_order(db: Db, user: Customer, order_id: int) -> Order:
    order = db.get(Order, order_id)
    if order is None or order.user_id != user.id:
        raise not_found("order")
    return order


@router.post("/orders", status_code=201, response_model=OrderOut)
def create_order(data: OrderIn, user: Customer, db: Db):
    return place_order(db, user, data)


@router.get("/orders", response_model=OrderList)
def list_orders(user: Customer, db: Db):
    query = select(Order).where(Order.user_id == user.id).order_by(Order.id.desc()).limit(100)
    return {"items": db.scalars(query).all()}


@router.get("/orders/last-delivery", response_model=LastDelivery)
def last_delivery(user: Customer, db: Db):
    """The details from the newest order, so the customer does not type them again."""
    query = select(Order).where(Order.user_id == user.id).order_by(Order.id.desc()).limit(1)
    return {"delivery": db.scalar(query)}


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_order(order_id: int, user: Customer, db: Db):
    return _own_order(db, user, order_id)


@router.post("/orders/{order_id}/cancel", response_model=OrderOut)
def cancel_order(order_id: int, user: Customer, db: Db):
    return change_status(db, _own_order(db, user, order_id), "cancelled", "customer")
