CV_TEXT = ("Jane Doe, Backend Engineer. Experience: Acme 2019 - Present, Python, FastAPI, PostgreSQL, "
           "Docker, AWS. Built REST APIs serving millions of requests. Education: BSc Computer Science.")


def upload(client, name="cv.txt", content=CV_TEXT.encode()):
    return client.post("/api/resumes", files={"file": (name, content, "application/octet-stream")})


def test_upload_extracts_skills_and_lists(auth_client):
    r = upload(auth_client)
    assert r.status_code == 201, r.text
    body = r.json()
    assert {"Python", "FastAPI", "PostgreSQL", "Docker", "AWS"} <= set(body["skills"])
    assert body["characters"] == len(CV_TEXT)
    assert [x["id"] for x in auth_client.get("/api/resumes").json()] == [body["id"]]


def test_upload_validation(auth_client):
    assert upload(auth_client, "cv.exe").status_code == 415
    assert upload(auth_client, "cv.pdf", b"not a pdf").status_code == 415
    assert upload(auth_client, "cv.txt", b"too short").status_code == 422
    assert upload(auth_client, "cv.txt", b"x" * (5 * 1024 * 1024 + 1)).status_code == 413


def test_users_cannot_see_each_others_cvs(auth_client, client):
    rid = upload(auth_client).json()["id"]
    other = client.post("/api/auth/register", json={"email": "other@example.com", "password": "password123"}).json()
    headers = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get("/api/resumes", headers=headers).json() == []
    assert client.delete(f"/api/resumes/{rid}", headers=headers).status_code == 404


def test_suggest_roles_without_llm_returns_503(auth_client):
    rid = upload(auth_client).json()["id"]
    assert auth_client.post(f"/api/resumes/{rid}/suggest-roles").status_code == 503


def test_delete(auth_client):
    rid = upload(auth_client).json()["id"]
    assert auth_client.delete(f"/api/resumes/{rid}").status_code == 204
    assert auth_client.get("/api/resumes").json() == []
