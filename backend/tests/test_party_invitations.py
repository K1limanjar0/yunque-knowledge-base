from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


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
    assert invitation["participant_count"] == 0
    assert invitation["is_confirmed_by_me"] is False
    assert invitation["participants"] == []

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


def test_party_invitation_confirm_and_cancel_are_idempotent(client: TestClient) -> None:
    admin = auth_headers(client)
    member = register_headers(client, "party-member", "聚会成员")
    created = client.post(
        "/api/party-invitations",
        headers=admin,
        json={
            "title": "周末聚餐",
            "location": "餐厅",
            "party_time": "2026-07-11T18:00:00",
            "host_name": "管理员",
            "status": "planning",
            "description": "晚餐",
        },
    ).json()

    confirmed = client.post(f"/api/party-invitations/{created['id']}/confirm", headers=member)
    confirmed_again = client.post(f"/api/party-invitations/{created['id']}/confirm", headers=member)
    listed_for_member = client.get("/api/party-invitations", headers=member)
    canceled = client.delete(f"/api/party-invitations/{created['id']}/confirm", headers=member)
    canceled_again = client.delete(f"/api/party-invitations/{created['id']}/confirm", headers=member)

    assert confirmed.status_code == 200
    assert confirmed.json()["participant_count"] == 1
    assert confirmed.json()["is_confirmed_by_me"] is True
    assert confirmed.json()["participants"][0]["display_name"] == "聚会成员"
    assert confirmed.json()["participants"][0]["avatar_url"] is None
    assert confirmed_again.status_code == 200
    assert confirmed_again.json()["participant_count"] == 1
    assert listed_for_member.status_code == 200
    assert listed_for_member.json()[0]["is_confirmed_by_me"] is True
    assert canceled.status_code == 200
    assert canceled.json()["participant_count"] == 0
    assert canceled.json()["is_confirmed_by_me"] is False
    assert canceled_again.status_code == 200
    assert canceled_again.json()["participant_count"] == 0


def test_party_invitations_require_login(client: TestClient) -> None:
    response = client.get("/api/party-invitations")

    assert response.status_code == 401
