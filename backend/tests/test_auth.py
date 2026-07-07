from pathlib import Path

from fastapi.testclient import TestClient


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_first_start_creates_default_admin(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["user"]["username"] == "admin"
    assert data["user"]["role"] == "admin"
    assert data["access_token"]


def test_me_returns_current_user(client: TestClient) -> None:
    login = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    token = login.json()["access_token"]

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["username"] == "admin"


def test_wrong_password_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "wrong"},
    )

    assert response.status_code == 401


def test_sentinel_secret_is_randomized(monkeypatch, tmp_path: Path) -> None:
    from app.config import get_settings

    monkeypatch.setenv("YUNQUE_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("YUNQUE_SECRET_KEY", "change-me-in-production")
    get_settings.cache_clear()
    first = get_settings().secret_key
    get_settings.cache_clear()
    second = get_settings().secret_key

    assert first != "change-me-in-production"
    assert second != "change-me-in-production"
    assert first != second

    get_settings.cache_clear()
