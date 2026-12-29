"""F1: search and filter medicines. F2: one medicine's details."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, or_, select

from app.db import Db
from app.errors import not_found
from app.models import Medicine
from app.schemas import MedicineDetails, MedicineList, MedicineOut

router = APIRouter(prefix="/api/medicines", tags=["F1 search", "F2 details"])

SEARCHED = (
    Medicine.name,
    Medicine.strength,
    func.replace(Medicine.strength, " ", ""),
    Medicine.form,
    Medicine.category,
)


@router.get("", response_model=MedicineList)
def list_medicines(
    db: Db,
    q: Annotated[str, Query(max_length=80)] = "",
    category: Annotated[str | None, Query(max_length=60)] = None,
    in_stock: bool = False,
    no_prescription: bool = False,
):
    query = select(Medicine).order_by(Medicine.name, Medicine.price_paisa)
    # Every word has to match somewhere, so "paracetamol 500 mg" and "500mg" both work.
    for word in q.split():
        query = query.where(or_(*(c.icontains(word, autoescape=True) for c in SEARCHED)))
    if category:
        query = query.where(Medicine.category == category)
    if in_stock:
        query = query.where(Medicine.stock > 0)
    if no_prescription:
        query = query.where(Medicine.needs_prescription.is_(False))

    counts = select(Medicine.category, func.count()).group_by(Medicine.category)
    categories = db.execute(counts.order_by(Medicine.category)).all()
    return {
        "items": db.scalars(query).all(),
        "categories": [{"name": name, "count": count} for name, count in categories],
    }


@router.get("/{slug}", response_model=MedicineDetails)
def get_medicine(slug: str, db: Db):
    medicine = db.scalar(select(Medicine).where(Medicine.slug == slug))
    if medicine is None:
        raise not_found("medicine")
    others = db.scalars(
        select(Medicine)
        .where(Medicine.name == medicine.name, Medicine.id != medicine.id)
        .order_by(Medicine.price_paisa)
    ).all()
    return {**MedicineOut.model_validate(medicine).model_dump(), "other_versions": others}
