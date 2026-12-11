
import pytest

from app.services import ai
from tests.test_searches import fake_jobs  # noqa: F401
from tests.test_resumes import upload


@pytest.fixture
def match_id(auth_client, fake_jobs):  # noqa: F811
    upload(auth_client)
    sid = auth_client.post("/api/searches", json={"query": "backend engineer"}).json()["id"]
    return auth_client.get(f"/api/searches/{sid}").json()["matches"][0]["id"]


def test_ai_endpoints_503_without_llm(auth_client, match_id):
    assert auth_client.post(f"/api/matches/{match_id}/insights").status_code == 503


def test_insights_are_cached(auth_client, match_id, monkeypatch):
    calls = []

    async def fake_complete_json(system, user, schema, **kw):
        calls.append(1)
        return schema.model_validate({"summary": "Strong fit", "strengths": ["Python"], "gaps": ["K8s"], "tips": []})

    monkeypatch.setattr(ai, "complete_json", fake_complete_json)
    a = auth_client.post(f"/api/matches/{match_id}/insights").json()
    b = auth_client.post(f"/api/matches/{match_id}/insights").json()
    assert a["insights"]["summary"] == "Strong fit" == b["insights"]["summary"]
    assert len(calls) == 1


def test_cover_letter_create_refine_edit(auth_client, match_id, monkeypatch):
    async def fake_text(system, user, **kw):
        return "Dear Hiring Manager, I am excited to apply. " * 3

    monkeypatch.setattr(ai, "complete_text", fake_text)
    cl = auth_client.post(f"/api/matches/{match_id}/cover-letters", json={"tone": "concise"}).json()
    assert cl["version"] == 1 and cl["tone"] == "concise"
    refined = auth_client.post(f"/api/cover-letters/{cl['id']}/refine", json={"instructions": "shorter"}).json()
    assert refined["version"] == 2 and refined["parent_id"] == cl["id"]
    edited = auth_client.put(f"/api/cover-letters/{cl['id']}", json={"content": "My own edited letter text here."})
    assert edited.json()["content"].startswith("My own")
    assert len(auth_client.get(f"/api/jobs/{cl['job_id']}/cover-letters").json()) == 2


def test_other_user_cannot_access_match(auth_client, client, match_id):
    tok = client.post("/api/auth/register", json={"email": "x@example.com", "password": "password123"}).json()
    r = client.get(f"/api/matches/{match_id}", headers={"Authorization": f"Bearer {tok['access_token']}"})
    assert r.status_code == 404
