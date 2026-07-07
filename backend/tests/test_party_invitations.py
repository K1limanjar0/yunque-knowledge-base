from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_party_invitation_crud_lifecycle(client: TestClient) -> None:
    headers = auth_headers(client)

    assert client.get("/api/party-invitations", headers=headers).json() == []

    created = client.post(
        "/api/party-invitations",
        headers=headers,
        json={
            "title": "周五桌游局",
            "location": "会议室 A",
            "party_time": "2026-07-10T19:30:00",
            "host_name": "小雀",
            "status": "planning",
            "description": "带上饮料和想玩的游戏。",
        },
    )

    assert created.status_code == 200
    invitation = created.json()
    assert invitation["title"] == "周五桌游局"
    assert invitation["status"] == "planning"

    listed = client.get("/api/party-invitations", headers=headers)

    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [invitation["id"]]

    updated = client.patch(
        f"/api/party-invitations/{invitation['id']}",
        headers=headers,
        json={"status": "confirmed", "location": "露台"},
    )

    assert updated.status_code == 200
    assert updated.json()["status"] == "confirmed"
    assert updated.json()["location"] == "露台"

    deleted = client.delete(f"/api/party-invitations/{invitation['id']}", headers=headers)
    listed_after_delete = client.get("/api/party-invitations", headers=headers)

    assert deleted.status_code == 204
    assert listed_after_delete.json() == []


def test_party_invitations_require_login(client: TestClient) -> None:
    response = client.get("/api/party-invitations")

    assert response.status_code == 401
