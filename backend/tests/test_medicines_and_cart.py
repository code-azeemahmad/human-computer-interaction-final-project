import pytest


def test_search_matches_part_of_a_name_in_any_case(client):
    items = client.get("/api/medicines", params={"q": "PARA"}).json()["items"]
    assert {item["slug"] for item in items} == {"paracetamol-500", "paracetamol-120"}


@pytest.mark.parametrize("query", ["Paracetamol 500 mg", "paracetamol 500mg", "500 para tablet"])
def test_search_by_name_and_strength(client, query):
    items = client.get("/api/medicines", params={"q": query}).json()["items"]
    assert [item["slug"] for item in items] == ["paracetamol-500"]


@pytest.mark.parametrize("query", ["%", "_", "zzzz"])
def test_search_without_match_is_empty(client, query):
    assert client.get("/api/medicines", params={"q": query}).json()["items"] == []


def test_filters_combine(client):
    items = client.get("/api/medicines", params={"category": "Allergy", "in_stock": "true"}).json()[
        "items"
    ]
    assert items == []


def test_filter_no_prescription(client):
    items = client.get("/api/medicines", params={"no_prescription": "true"}).json()["items"]
    assert "amoxicillin-500" not in {item["slug"] for item in items}


def test_list_returns_category_counts(client):
    categories = client.get("/api/medicines").json()["categories"]
    assert {"name": "Pain and fever", "count": 2} in categories


def test_details_include_other_versions(client):
    body = client.get("/api/medicines/paracetamol-500").json()
    assert body["price_paisa"] == 3000
    assert [item["slug"] for item in body["other_versions"]] == ["paracetamol-120"]


def test_unknown_medicine_is_404(client):
    assert client.get("/api/medicines/none").status_code == 404


def check(client, *lines):
    body = {"lines": [{"medicine_id": m, "quantity": q} for m, q in lines]}
    return client.post("/api/cart/check", json=body)


def test_cart_check_adds_delivery_fee(client, ids):
    body = check(client, (ids["paracetamol-500"], 2)).json()
    assert (body["subtotal_paisa"], body["delivery_paisa"], body["total_paisa"]) == (
        6000,
        15000,
        21000,
    )
    assert body["can_check_out"] is True
    assert body["needs_prescription"] is False


def test_cart_check_free_delivery_from_2000_rupees(app, client, ids):
    from app.models import Medicine

    with app.state.session_factory() as db:
        db.get(Medicine, ids["paracetamol-500"]).price_paisa = 100_000
        db.commit()
    assert check(client, (ids["paracetamol-500"], 2)).json()["delivery_paisa"] == 0


def test_cart_check_reports_stock_limit_and_missing(client, ids):
    body = check(
        client,
        (ids["cetirizine-10"], 1),
        (ids["amoxicillin-500"], 5),
        (ids["paracetamol-500"], 6),
        (9999, 1),
    ).json()
    assert [line["problem"] for line in body["lines"]] == [
        "out_of_stock",
        "not_enough_stock",
        "over_limit",
        "unavailable",
    ]
    assert body["can_check_out"] is False


def test_empty_cart_cannot_check_out(client):
    body = check(client).json()
    assert body["can_check_out"] is False
    assert body["total_paisa"] == 0


def test_cart_rejects_duplicate_lines(client, ids):
    medicine = ids["paracetamol-500"]
    assert check(client, (medicine, 1), (medicine, 1)).status_code == 422
