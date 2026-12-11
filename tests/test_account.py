from app.db import SessionLocal
from app.models import Resume, Search
from tests.test_resumes import upload
from tests.test_searches import fake_jobs  # noqa: F401


def test_export_contains_user_data(auth_client, fake_jobs):  # noqa: F811
    upload(auth_client)
    auth_client.post("/api/searches", json={"query": "backend"})
    data = auth_client.get("/api/account/export").json()
    assert data["user"]["email"] == "jane@example.com"
    assert len(data["cvs"]) == 1 and len(data["searches"]) == 1 and data["searches"][0]["matches"]


def test_delete_account_removes_everything(auth_client, fake_jobs):  # noqa: F811
    upload(auth_client)
    auth_client.post("/api/searches", json={"query": "backend"})
    assert auth_client.request("DELETE", "/api/account", json={"password": "wrong"}).status_code == 403
    assert auth_client.request("DELETE", "/api/account", json={"password": "s3cretpass"}).status_code == 204
    assert auth_client.get("/api/auth/me").status_code == 401
    with SessionLocal() as db:
        assert db.query(Resume).count() == 0 and db.query(Search).count() == 0
