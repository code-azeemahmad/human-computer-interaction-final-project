from concurrent.futures import ThreadPoolExecutor

import pytest
from conftest import DELIVERY, PNG, place, upload

from app.models import Medicine


def stock_of(app, medicine_id: int) -> int:
    with app.state.session_factory() as db:
        return db.get(Medicine, medicine_id).stock


def test_order_without_prescription_is_confirmed(app, sign_in, ids):
    client = sign_in("ayesha")
    response = place(client, ids["paracetamol-500"], 2)

    assert response.status_code == 201
    order = response.json()
    assert order["status"] == "confirmed"
    assert order["total_paisa"] == 21000
    assert order["number"].startswith("GP-")
    assert stock_of(app, ids["paracetamol-500"]) == 8


def test_order_needs_sign_in(client, ids):
    assert place(client, ids["paracetamol-500"]).status_code == 401


def test_pharmacist_cannot_order(sign_in, ids):
    assert place(sign_in("sana"), ids["paracetamol-500"]).status_code == 403


def test_prescription_medicine_needs_a_file(app, sign_in, ids):
    response = place(sign_in("ayesha"), ids["amoxicillin-500"])
    assert response.status_code == 422
    assert "prescription" in response.json()["error"]["fields"]
    assert stock_of(app, ids["amoxicillin-500"]) == 4


def test_order_with_prescription_waits_for_review(sign_in, ids):
    client = sign_in("ayesha")
    prescription = upload(client).json()
    response = place(client, ids["amoxicillin-500"], prescription_id=prescription["id"])
    assert response.json()["status"] == "awaiting_review"


def test_prescription_is_used_once_and_only_by_owner(sign_in, ids):
    ayesha, omar = sign_in("ayesha"), sign_in("omar")
    prescription_id = upload(ayesha).json()["id"]
    medicine = ids["amoxicillin-500"]

    assert place(omar, medicine, prescription_id=prescription_id).status_code == 422
    assert place(ayesha, medicine, prescription_id=prescription_id).status_code == 201
    assert place(ayesha, medicine, prescription_id=prescription_id).status_code == 422


def test_failed_order_changes_nothing(app, sign_in, ids):
    client = sign_in("ayesha")
    response = client.post(
        "/api/orders",
        json={
            "lines": [
                {"medicine_id": ids["paracetamol-500"], "quantity": 2},
                {"medicine_id": ids["cetirizine-10"], "quantity": 1},
            ],
            "delivery": DELIVERY,
        },
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "CART_PROBLEM"
    assert stock_of(app, ids["paracetamol-500"]) == 10
    assert client.get("/api/orders").json()["items"] == []


@pytest.mark.parametrize(
    ("field", "value"), [("phone", "12345"), ("address", " "), ("area", ""), ("name", "")]
)
def test_delivery_details_are_checked(sign_in, ids, field, value):
    response = place(sign_in("ayesha"), ids["paracetamol-500"], delivery={**DELIVERY, field: value})
    assert response.status_code == 422
    assert list(response.json()["error"]["fields"]) == [field]


def test_customer_sees_only_own_orders(sign_in, ids):
    ayesha, omar = sign_in("ayesha"), sign_in("omar")
    order_id = place(ayesha, ids["paracetamol-500"]).json()["id"]

    assert len(ayesha.get("/api/orders").json()["items"]) == 1
    assert omar.get("/api/orders").json()["items"] == []
    assert omar.get(f"/api/orders/{order_id}").status_code == 404
    assert omar.post(f"/api/orders/{order_id}/cancel").status_code == 404


def test_cancel_restores_stock_once(app, sign_in, ids):
    client = sign_in("ayesha")
    order_id = place(client, ids["paracetamol-500"], 3).json()["id"]

    assert client.post(f"/api/orders/{order_id}/cancel").json()["status"] == "cancelled"
    assert client.post(f"/api/orders/{order_id}/cancel").status_code == 409
    assert stock_of(app, ids["paracetamol-500"]) == 10


@pytest.mark.parametrize(
    ("content", "status"),
    [
        (PNG, 201),
        (b"\xff\xd8\xff\xe0data", 201),
        (b"%PDF-1.7 data", 201),
        (b"MZ not an image", 415),
        (b"", 415),
        (PNG + b"0" * (5 * 1024 * 1024), 413),
    ],
)
def test_upload_checks_content_and_size(sign_in, content, status):
    assert upload(sign_in("ayesha"), content).status_code == status


def test_prescription_file_is_private(client, sign_in):
    ayesha = sign_in("ayesha")
    url = f"/api/prescriptions/{upload(ayesha, name='../../evil.png').json()['id']}/file"

    assert ayesha.get(url).content == PNG
    assert ayesha.get(url).headers["x-content-type-options"] == "nosniff"
    assert sign_in("sana").get(url).status_code == 200
    assert sign_in("omar").get(url).status_code == 404
    assert client.get(url).status_code == 401


def test_two_buyers_cannot_both_get_the_last_packs(app, sign_in, ids):
    buyers = [sign_in("ayesha"), sign_in("omar")]
    medicine = ids["paracetamol-120"]  # 5 packs in stock, each buyer wants 3

    with ThreadPoolExecutor(2) as pool:
        codes = list(pool.map(lambda buyer: place(buyer, medicine, 3).status_code, buyers))

    assert sorted(codes) == [201, 409]
    assert stock_of(app, medicine) == 2


def test_stock_that_sells_out_during_checkout_is_a_cart_problem(app, ids):
    from app.errors import AppError
    from app.services.orders import _take_stock

    with app.state.session_factory() as db, pytest.raises(AppError) as error:
        _take_stock(db, ids["paracetamol-120"], 6)
    assert error.value.code == "CART_PROBLEM"


def test_last_delivery_is_empty_before_the_first_order(sign_in):
    assert sign_in("ayesha").get("/api/orders/last-delivery").json() == {"delivery": None}


def test_last_delivery_returns_own_latest_details(sign_in, ids):
    ayesha, omar = sign_in("ayesha"), sign_in("omar")
    place(ayesha, ids["paracetamol-500"])
    place(ayesha, ids["paracetamol-500"], delivery={**DELIVERY, "area": "Gulberg"})

    assert ayesha.get("/api/orders/last-delivery").json()["delivery"]["area"] == "Gulberg"
    assert omar.get("/api/orders/last-delivery").json() == {"delivery": None}


def test_huge_upload_is_refused_before_sign_in_is_checked(client):
    headers = {"content-length": str(50 * 1024 * 1024)}
    response = client.post("/api/prescriptions", headers=headers, content=b"")
    assert response.status_code == 413
    assert "5 MB" in response.json()["error"]["message"]


def test_request_without_a_size_is_refused(client):
    response = client.post("/api/prescriptions", content=iter([b"abc"]))
    assert response.status_code == 411
