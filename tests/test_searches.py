import pytest

from app.services import job_sources
from tests.test_resumes import CV_TEXT, upload

POSTINGS = [
    job_sources.JobPosting(title="Python Backend Engineer", company="Acme", url="https://acme/1", source="Remotive",
                           description="3+ years Python, FastAPI, PostgreSQL, Docker, AWS. Kubernetes a plus.",
                           location="Remote", remote=True),
    job_sources.JobPosting(title="Registered Nurse", company="Hospital", url="https://h/1", source="Arbeitnow",
                           description="Patient care.", location="Berlin"),
]


@pytest.fixture
def fake_jobs(monkeypatch):
    async def fake_search(query, location=None, **kw):
        return list(POSTINGS)
    monkeypatch.setattr(job_sources, "search_jobs", fake_search)


def test_search_requires_cv(auth_client, fake_jobs):
    assert auth_client.post("/api/searches", json={"query": "backend engineer"}).status_code == 400


def test_search_runs_and_ranks_matches(auth_client, fake_jobs):
    upload(auth_client)
    r = auth_client.post("/api/searches", json={"query": "backend engineer"})
    assert r.status_code == 202, r.text
    sid = r.json()["id"]

    detail = auth_client.get(f"/api/searches/{sid}").json()  # background task ran after response
    assert detail["status"] == "completed"
    assert [m["job"]["company"] for m in detail["matches"]] == ["Acme", "Hospital"]
    top = detail["matches"][0]
    assert top["score"] > 70 and "Kubernetes" in top["missing_skills"] and top["job"]["url"] == "https://acme/1"
    assert [e["stage"] for e in detail["events"]][-1] == "done"

    filtered = auth_client.get(f"/api/searches/{sid}?min_score=50").json()
    assert len(filtered["matches"]) == 1

    listing = auth_client.get("/api/searches").json()
    assert listing[0]["match_count"] == 2 and listing[0]["best_score"] == top["score"]


def test_remote_only_filter(auth_client, fake_jobs):
    upload(auth_client)
    sid = auth_client.post("/api/searches", json={"query": "engineer", "remote_only": True}).json()["id"]
    assert len(auth_client.get(f"/api/searches/{sid}").json()["matches"]) == 1


def test_websocket_replays_history(auth_client, fake_jobs):
    upload(auth_client)
    sid = auth_client.post("/api/searches", json={"query": "backend"}).json()["id"]
    token = auth_client.headers["Authorization"].split()[1]
    with auth_client.websocket_connect(f"/ws/searches/{sid}?token={token}") as ws:
        stages = []
        while True:
            try:
                stages.append(ws.receive_json()["stage"])
            except Exception:
                break
    assert stages[0] == "fetch" and stages[-1] == "done"


def test_failed_provider_marks_search_failed(auth_client, monkeypatch):
    async def boom(*a, **k):
        raise RuntimeError("network down")
    monkeypatch.setattr(job_sources, "search_jobs", boom)
    upload(auth_client)
    sid = auth_client.post("/api/searches", json={"query": "backend"}).json()["id"]
    d = auth_client.get(f"/api/searches/{sid}").json()
    assert d["status"] == "failed" and d["events"][-1]["stage"] == "error"
