import httpx
import pytest
import respx

from app.services.job_sources import (
    AdzunaProvider,
    ArbeitnowProvider,
    JSearchProvider,
    RemotiveProvider,
    html_to_text,
    search_jobs,
)


def test_html_to_text_strips_tags_and_entities():
    assert html_to_text("<p>Hello&nbsp;<b>world</b></p><ul><li>One</li></ul>") == "Hello\xa0world\n\nOne"


@respx.mock
async def test_remotive_normalizes_fields():
    respx.get(RemotiveProvider.url).mock(
        return_value=httpx.Response(200, json={"jobs": [{
            "title": "Python Developer", "company_name": "Acme", "url": "https://remotive.com/1",
            "description": "<p>Build APIs</p>", "candidate_required_location": "Worldwide",
            "job_type": "full_time", "salary": "$100k", "publication_date": "2026-12-01",
            "tags": ["python"],
        }]})
    )
    jobs = await search_jobs("python", providers=[RemotiveProvider()])
    assert len(jobs) == 1
    j = jobs[0]
    assert (j.title, j.company, j.url, j.source) == ("Python Developer", "Acme", "https://remotive.com/1", "Remotive")
    assert j.description == "Build APIs" and j.remote and j.job_type == "Full Time"


@respx.mock
async def test_arbeitnow_filters_by_query():
    respx.get(ArbeitnowProvider.url).mock(
        return_value=httpx.Response(200, json={"data": [
            {"title": "Senior Python Engineer", "company_name": "A", "url": "https://a/1", "tags": [], "remote": True},
            {"title": "Sales Manager", "company_name": "B", "url": "https://b/1", "tags": [], "remote": True},
        ]})
    )
    jobs = await search_jobs("python engineer", providers=[ArbeitnowProvider()])
    assert [j.company for j in jobs] == ["A"]


@respx.mock
async def test_adzuna_maps_salary_and_location():
    respx.get(url__startswith="https://api.adzuna.com/").mock(
        return_value=httpx.Response(200, json={"results": [{
            "title": "Data Analyst", "company": {"display_name": "Data Co"},
            "location": {"display_name": "London"}, "redirect_url": "https://adzuna/1",
            "description": "SQL", "salary_min": 40000, "salary_max": 50000,
        }]})
    )
    jobs = await search_jobs("data analyst", "London", providers=[AdzunaProvider("id", "key", "gb")])
    assert jobs[0].salary == "40,000 - 50,000" and jobs[0].location == "London"


def test_key_based_providers_disabled_without_keys():
    assert not AdzunaProvider(None, None).enabled
    assert not JSearchProvider(None).enabled


@respx.mock
async def test_failing_provider_is_skipped_and_duplicates_removed():
    respx.get(RemotiveProvider.url).mock(return_value=httpx.Response(500))
    respx.get(url__startswith="https://jsearch").mock(
        return_value=httpx.Response(200, json={"data": [
            {"job_title": "ML Engineer", "employer_name": "X", "job_apply_link": "https://x/1"},
            {"job_title": "ML  engineer", "employer_name": "x", "job_apply_link": "https://x/2"},
        ]})
    )
    jobs = await search_jobs("ml", providers=[RemotiveProvider(), JSearchProvider("k")])
    assert len(jobs) == 1 and jobs[0].source == "JSearch"
