from fastapi.testclient import TestClient


def admin_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_admin_can_create_member(client: TestClient) -> None:
    response = client.post(
        "/api/users",
        headers=admin_headers(client),
        json={
            "username": "alice",
            "display_name": "Alice",
            "password": "secret123",
            "role": "member",
        },
    )
    assert response.status_code == 200
    assert response.json()["username"] == "alice"
    assert response.json()["role"] == "member"


def test_created_member_can_login(client: TestClient) -> None:
    headers = admin_headers(client)
    client.post(
        "/api/users",
        headers=headers,
        json={
            "username": "alice",
            "display_name": "Alice",
            "password": "secret123",
            "role": "member",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={"username": "alice", "password": "secret123"},
    )
    assert response.status_code == 200


def test_disabled_user_cannot_login(client: TestClient) -> None:
    headers = admin_headers(client)
    created = client.post(
        "/api/users",
        headers=headers,
        json={
            "username": "bob",
            "display_name": "Bob",
            "password": "secret123",
            "role": "member",
        },
    )
    user_id = created.json()["id"]
    client.patch(f"/api/users/{user_id}", headers=headers, json={"is_active": False})
    response = client.post(
        "/api/auth/login",
        json={"username": "bob", "password": "secret123"},
    )
    assert response.status_code == 401


def test_member_cannot_list_users(client: TestClient) -> None:
    headers = admin_headers(client)
    client.post(
        "/api/users",
        headers=headers,
        json={
            "username": "alice",
            "display_name": "Alice",
            "password": "secret123",
            "role": "member",
        },
    )
    login = client.post(
        "/api/auth/login",
        json={"username": "alice", "password": "secret123"},
    )
    member_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    response = client.get("/api/users", headers=member_headers)
    assert response.status_code == 403


def test_current_user_can_update_profile(client: TestClient) -> None:
    headers = admin_headers(client)
    client.post(
        "/api/users",
        headers=headers,
        json={
            "username": "profile-member",
            "display_name": "Profile Member",
            "password": "secret123",
            "role": "member",
        },
    )
    login = client.post(
        "/api/auth/login",
        json={"username": "profile-member", "password": "secret123"},
    )
    member_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    response = client.patch(
        "/api/users/me",
        headers=member_headers,
        json={
            "display_name": "Updated Profile",
            "avatar_url": "/uploads/images/avatar.webp",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["username"] == "profile-member"
    assert data["display_name"] == "Updated Profile"
    assert data["avatar_url"] == "/uploads/images/avatar.webp"
    assert data["role"] == "member"

    me = client.get("/api/auth/me", headers=member_headers)
    assert me.status_code == 200
    assert me.json()["display_name"] == "Updated Profile"
    assert me.json()["avatar_url"] == "/uploads/images/avatar.webp"


def test_cannot_disable_or_demote_last_active_admin(client: TestClient) -> None:
    headers = admin_headers(client)
    users = client.get("/api/users", headers=headers).json()
    admin_user = next(user for user in users if user["username"] == "admin")

    disable = client.patch(
        f"/api/users/{admin_user['id']}",
        headers=headers,
        json={"is_active": False},
    )
    demote = client.patch(
        f"/api/users/{admin_user['id']}",
        headers=headers,
        json={"role": "member"},
    )

    assert disable.status_code == 400
    assert disable.json()["detail"] == "At least one active admin is required"
    assert demote.status_code == 400
    assert demote.json()["detail"] == "At least one active admin is required"


def test_admin_can_demote_self_when_another_active_admin_exists(client: TestClient) -> None:
    headers = admin_headers(client)
    second_admin = client.post(
        "/api/users",
        headers=headers,
        json={
            "username": "second-admin",
            "display_name": "Second Admin",
            "password": "secret123",
            "role": "admin",
        },
    )
    assert second_admin.status_code == 200

    users = client.get("/api/users", headers=headers).json()
    admin_user = next(user for user in users if user["username"] == "admin")
    demote = client.patch(
        f"/api/users/{admin_user['id']}",
        headers=headers,
        json={"role": "member"},
    )

    assert demote.status_code == 200
    assert demote.json()["role"] == "member"
