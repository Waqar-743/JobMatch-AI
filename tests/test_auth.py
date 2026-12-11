def test_register_login_and_me(client):
    r = client.post("/api/auth/register", json={"email": "A@Example.com", "password": "password123"})
    assert r.status_code == 201
    assert r.json()["user"]["email"] == "a@example.com"

    assert client.post("/api/auth/register", json={"email": "a@example.com", "password": "password123"}).status_code == 409
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "wrongpass"}).status_code == 401

    token = client.post("/api/auth/login", json={"email": "a@example.com", "password": "password123"}).json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["email"] == "a@example.com"


def test_protected_routes_need_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_short_password_rejected(client):
    assert client.post("/api/auth/register", json={"email": "b@example.com", "password": "short"}).status_code == 422


def test_update_preferences(auth_client):
    r = auth_client.patch("/api/auth/me", json={"default_location": "Lahore", "remote_only": True, "min_match_score": 60})
    assert r.status_code == 200
    assert r.json()["default_location"] == "Lahore" and r.json()["remote_only"] is True


def test_skill_aliases_endpoint(client):
    data = client.get("/api/meta/skills").json()
    assert "postgres" in data["PostgreSQL"]
