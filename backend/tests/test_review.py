import pytest
from conftest import place, upload

from app.models import Medicine


@pytest.fixture
def waiting(sign_in, ids):
    """An order that waits for the pharmacist, with both signed-in clients."""
    customer = sign_in("ayesha")
    prescription_id = upload(customer).json()["id"]
    order = place(customer, ids["amoxicillin-500"], 2, prescription_id=prescription_id).json()
    return customer, sign_in("sana"), order["id"]


def move(client, order_id, to, reason=None):
    return client.post(
        f"/api/pharmacist/orders/{order_id}/status", json={"to": to, "reason": reason}
    )


def test_queue_is_for_pharmacists_only(client, sign_in):
    assert client.get("/api/pharmacist/orders").status_code == 401
    assert sign_in("ayesha").get("/api/pharmacist/orders").status_code == 403


def test_queue_lists_waiting_orders_with_counts(waiting):
    _, pharmacist, order_id = waiting
    body = pharmacist.get("/api/pharmacist/orders", params={"status": "awaiting_review"}).json()
    assert [order["id"] for order in body["items"]] == [order_id]
    assert body["items"][0]["customer_name"] == "Ayesha"
    assert body["counts"]["awaiting_review"] == 1


def test_order_moves_through_every_step(waiting):
    customer, pharmacist, order_id = waiting
    for step in ("confirmed", "out_for_delivery", "delivered"):
        assert move(pharmacist, order_id, step).json()["status"] == step
    order = customer.get(f"/api/orders/{order_id}").json()
    assert [event["status"] for event in order["events"]] == [
        "awaiting_review",
        "confirmed",
        "out_for_delivery",
        "delivered",
    ]


def test_reject_needs_a_reason_and_restores_stock(app, waiting, ids):
    customer, pharmacist, order_id = waiting
    assert move(pharmacist, order_id, "rejected", " ").status_code == 422
    assert move(pharmacist, order_id, "rejected", "The date is missing").status_code == 200

    order = customer.get(f"/api/orders/{order_id}").json()
    assert order["events"][-1]["note"] == "The date is missing"
    with app.state.session_factory() as db:
        assert db.get(Medicine, ids["amoxicillin-500"]).stock == 4


@pytest.mark.parametrize("to", ["delivered", "out_for_delivery", "awaiting_review", "cancelled"])
def test_steps_cannot_be_skipped(waiting, to):
    _, pharmacist, order_id = waiting
    assert move(pharmacist, order_id, to).status_code == 409


def test_customer_cannot_cancel_after_dispatch(waiting):
    customer, pharmacist, order_id = waiting
    move(pharmacist, order_id, "confirmed")
    move(pharmacist, order_id, "out_for_delivery")
    assert customer.post(f"/api/orders/{order_id}/cancel").status_code == 409


def test_unknown_order_is_404(sign_in):
    assert move(sign_in("sana"), 999, "confirmed").status_code == 404
