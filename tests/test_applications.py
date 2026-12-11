import pytest

from tests.test_resumes import upload
from tests.test_searches import fake_jobs  # noqa: F401


@pytest.fixture
def match(auth_client, fake_jobs):  # noqa: F811
    upload(auth_client)
    sid = auth_client.post("/api/searches", json={"query": "backend engineer"}).json()["id"]
    return auth_client.get(f"/api/searches/{sid}").json()["matches"][0]


def test_track_move_and_stats(auth_client, match):
    a = auth_client.post("/api/applications", json={"job_id": match["job"]["id"], "match_id": match["id"]}).json()
    assert a["status"] == "saved" and a["applied_at"] is None and a["score"] == match["score"]

    # Tracking the same job again updates, never duplicates.
    again = auth_client.post("/api/applications", json={"job_id": match["job"]["id"], "status": "applied"}).json()
    assert again["id"] == a["id"] and again["applied_at"] is not None

    moved = auth_client.patch(f"/api/applications/{a['id']}", json={
        "status": "interview", "notes": "Call on Monday", "follow_up_at": "2020-01-01T09:00:00Z"}).json()
    assert moved["status"] == "interview" and moved["notes"] == "Call on Monday"

    stats = auth_client.get("/api/applications/stats").json()
    assert stats["total"] == 1 and stats["by_status"]["interview"] == 1
    assert stats["response_rate"] == 100 and stats["follow_ups_due"] == 1

    # Search results show the tracked status.
    m = auth_client.get(f"/api/matches/{match['id']}").json()
    assert m["application_status"] == "interview"

    assert auth_client.delete(f"/api/applications/{a['id']}").status_code == 204
    assert auth_client.get("/api/applications").json() == []


def test_invalid_status_rejected(auth_client, match):
    r = auth_client.post("/api/applications", json={"job_id": match["job"]["id"], "status": "hired!!"})
    assert r.status_code == 422
