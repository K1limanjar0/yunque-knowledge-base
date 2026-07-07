from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlmodel import Session


def register_headers(client: TestClient, username: str, display_name: str) -> dict[str, str]:
    response = client.post(
        "/api/auth/register",
        json={
            "username": username,
            "display_name": display_name,
            "password": "secret123",
        },
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def current_user_id(client: TestClient, headers: dict[str, str]) -> int:
    response = client.get("/api/auth/me", headers=headers)
    assert response.status_code == 200
    return response.json()["id"]


def test_daily_checkin_status_create_and_duplicate(client: TestClient) -> None:
    headers = register_headers(client, "checkin-user", "签到用户")

    initial = client.get("/api/daily-checkins/status", headers=headers)
    created = client.post("/api/daily-checkins", headers=headers, json={"note": "今天已到"})
    duplicate = client.post("/api/daily-checkins", headers=headers, json={"note": "重复签到"})
    status = client.get("/api/daily-checkins/status", headers=headers)

    assert initial.status_code == 200
    assert initial.json()["checked_today"] is False
    assert initial.json()["current_streak"] == 0
    assert initial.json()["total_count"] == 0
    assert created.status_code == 200
    assert created.json()["note"] == "今天已到"
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Already checked in today"
    assert status.json()["checked_today"] is True
    assert status.json()["current_streak"] == 1
    assert status.json()["total_count"] == 1
    assert status.json()["recent_checkins"][0]["note"] == "今天已到"


def test_daily_checkin_streak_counts_consecutive_days(client: TestClient) -> None:
    from app.database import engine
    from app.models import DailyCheckin

    headers = register_headers(client, "streak-user", "连续签到用户")
    user_id = current_user_id(client, headers)
    today = date.today()

    with Session(engine) as session:
        session.add(DailyCheckin(user_id=user_id, checkin_date=today - timedelta(days=2), note="前天"))
        session.add(DailyCheckin(user_id=user_id, checkin_date=today - timedelta(days=1), note="昨天"))
        session.commit()

    created = client.post("/api/daily-checkins", headers=headers, json={"note": "今天"})
    status = client.get("/api/daily-checkins/status", headers=headers)

    assert created.status_code == 200
    assert status.status_code == 200
    assert status.json()["current_streak"] == 3
    assert status.json()["total_count"] == 3


def test_daily_checkins_require_login(client: TestClient) -> None:
    response = client.get("/api/daily-checkins/status")

    assert response.status_code == 401
