from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_sports_checkin_crud_lifecycle(client: TestClient) -> None:
    headers = auth_headers(client)

    assert client.get("/api/sports-checkins", headers=headers).json() == []

    created = client.post(
        "/api/sports-checkins",
        headers=headers,
        json={
            "member_name": "小云",
            "sport_type": "running",
            "checkin_date": "2026-07-06",
            "duration_minutes": 45,
            "distance_km": 6.2,
            "note": "晨跑完成",
        },
    )

    assert created.status_code == 200
    checkin = created.json()
    assert checkin["member_name"] == "小云"
    assert checkin["sport_type"] == "running"

    listed = client.get("/api/sports-checkins", headers=headers)

    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [checkin["id"]]

    updated = client.patch(
        f"/api/sports-checkins/{checkin['id']}",
        headers=headers,
        json={"duration_minutes": 50, "note": "加跑一圈"},
    )

    assert updated.status_code == 200
    assert updated.json()["duration_minutes"] == 50
    assert updated.json()["note"] == "加跑一圈"

    deleted = client.delete(f"/api/sports-checkins/{checkin['id']}", headers=headers)
    listed_after_delete = client.get("/api/sports-checkins", headers=headers)

    assert deleted.status_code == 204
    assert listed_after_delete.json() == []


def test_sports_checkins_require_login(client: TestClient) -> None:
    response = client.get("/api/sports-checkins")

    assert response.status_code == 401
