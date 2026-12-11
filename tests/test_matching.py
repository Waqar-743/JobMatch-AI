from datetime import date

from app.services.matching import cv_years, match, required_years, tfidf_cosine
from app.services.skills import extract_skills

CV = """Jane Doe - Backend Engineer
Experience
Backend Engineer, Acme (2019 - Present): built REST APIs with Python, FastAPI and PostgreSQL.
Deployed services with Docker on AWS. Wrote unit tests with pytest.
Software Intern, Beta (2018 - 2019): React.js dashboards.
"""

JOB_GOOD = ("Senior Python Backend Engineer",
            "We need 3+ years building REST APIs in Python (FastAPI or Django), PostgreSQL, Docker and AWS. Kubernetes is a plus.")
JOB_BAD = ("Registered Nurse", "Provide patient care in a hospital ward. 2+ years of clinical experience required.")


def test_extract_skills_handles_aliases_and_boundaries():
    skills = extract_skills("Worked with React.js, node, C++ and c# plus PostgreSQL; reactive mindset")
    assert {"React", "Node.js", "C++", "C#", "PostgreSQL"} <= skills
    assert "Microsoft Office" not in extract_skills("I gave my word")
    assert "REST APIs" not in extract_skills("the rest of the team")


def test_years_parsing():
    assert required_years("Requires 5+ years of Python and 3 years of AWS") == 3
    assert required_years("no requirement") is None
    assert cv_years(CV, today=date(2026, 1, 1)) == 8.0


def test_good_match_scores_higher_and_is_explainable():
    good = match(CV, *JOB_GOOD, query="backend engineer")
    bad = match(CV, *JOB_BAD, query="backend engineer")
    assert good.score > 70 > bad.score
    assert {"Python", "FastAPI", "PostgreSQL", "Docker", "AWS"} <= set(good.matched_skills)
    assert "Kubernetes" in good.missing_skills
    assert "Python" in good.evidence["Python"]
    assert set(good.breakdown) == {"skills", "similarity", "title", "experience"}


def test_score_is_deterministic():
    assert match(CV, *JOB_GOOD).score == match(CV, *JOB_GOOD).score


def test_tfidf_cosine_bounds():
    assert tfidf_cosine("python fastapi", "python fastapi") > 0.99
    assert tfidf_cosine("python", "nursing") == 0.0


def test_github_actions_does_not_imply_git():
    skills = extract_skills("CI/CD with GitHub Actions")
    assert "GitHub Actions" in skills and "Git" not in skills
