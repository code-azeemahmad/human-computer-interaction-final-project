from concurrent.futures import ThreadPoolExecutor

from conftest import PASSWORD

from app.errors import AppError
from app.security import SignInLimiter


def test_register_creates_customer_and_signs_in(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Bilal", "email": " Bilal@Example.com ", "password": "long-enough-1"},
    )

    assert response.status_code == 201
    assert response.json()["user"]["role"] == "customer"
    assert client.get("/api/auth/me").json()["user"]["email"] == "bilal@example.com"


def test_register_cannot_choose_a_role(client):
    client.post(
        "/api/auth/register",
        json={"name": "B", "email": "b@example.com", "password": "long-enough-1", "role": "x"},
    )
    assert client.get("/api/auth/me").json()["user"]["role"] == "customer"


def test_register_rejects_used_email(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "A", "email": "ayesha@example.com", "password": "long-enough-1"},
    )
    assert response.status_code == 409
    assert "email" in response.json()["error"]["fields"]


def test_register_reports_each_bad_field(client):
    response = client.post(
        "/api/auth/register", json={"name": " ", "email": "nope", "password": "short"}
    )
    assert response.status_code == 422
    assert set(response.json()["error"]["fields"]) == {"name", "email", "password"}


def test_sign_in_hides_which_part_was_wrong(client):
    wrong = client.post(
        "/api/auth/sign-in", json={"email": "ayesha@example.com", "password": "wrong-one"}
    )
    unknown = client.post(
        "/api/auth/sign-in", json={"email": "ghost@example.com", "password": "wrong-one"}
    )
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_sign_in_is_blocked_after_five_failures(client):
    for _ in range(5):
        client.post("/api/auth/sign-in", json={"email": "ayesha@example.com", "password": "no"})
    response = client.post(
        "/api/auth/sign-in", json={"email": "ayesha@example.com", "password": PASSWORD}
    )
    assert response.status_code == 429


def test_sign_out_ends_the_session(sign_in):
    client = sign_in("ayesha")
    token = client.cookies["session"]
    assert client.post("/api/auth/sign-out").status_code == 204
    client.cookies.set("session", token)
    assert client.get("/api/auth/me").json() == {"user": None}


def test_session_cookie_is_http_only(client):
    response = client.post(
        "/api/auth/sign-in", json={"email": "ayesha@example.com", "password": PASSWORD}
    )
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie


def test_attempts_sent_together_all_count():
    limiter = SignInLimiter()

    def attempt(_: int) -> bool:
        try:
            limiter.count_attempt("host|a@example.com")
        except AppError:
            return False
        return True

    with ThreadPoolExecutor(max_workers=8) as pool:
        allowed = sum(pool.map(attempt, range(40)))
    assert allowed == 5
