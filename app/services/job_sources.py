"""Real job listings from public job-board APIs.

Every provider returns normalized ``JobPosting`` objects with a real apply URL.
Providers that need an API key are skipped automatically when no key is set.

Sources and their terms:
- Remotive (no key): https://github.com/remotive-com/remote-jobs-api
  Attribution required; keep requests low (a few per minute).
- Arbeitnow (no key): https://www.arbeitnow.com/blog/job-board-api
- Adzuna (free key): https://developer.adzuna.com/
- JSearch via RapidAPI (key): https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch
"""
from __future__ import annotations

import asyncio
import hashlib
import html
import logging
import math
import re
from dataclasses import asdict, dataclass, field
from typing import List, Optional

import httpx

logger = logging.getLogger(__name__)

USER_AGENT = "JobMatchAI/2.0 (+https://github.com/Waqar-743/JobMatch-AI)"
TIMEOUT = httpx.Timeout(15.0, connect=5.0)


@dataclass
class JobPosting:
    title: str
    company: str
    url: str
    source: str
    description: str = ""
    location: str = ""
    remote: bool = False
    job_type: str = ""
    salary: str = ""
    posted_at: str = ""
    tags: List[str] = field(default_factory=list)

    @property
    def fingerprint(self) -> str:
        key = f"{_norm(self.title)}|{_norm(self.company)}"
        return hashlib.sha1(key.encode()).hexdigest()

    def to_dict(self) -> dict:
        return asdict(self)


def _norm(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


_TAG_RE = re.compile(r"<[^>]+>")
_BLOCK_RE = re.compile(r"</?(p|div|br|li|ul|ol|h[1-6])[^>]*>", re.I)


def html_to_text(raw: str) -> str:
    """Convert an HTML job description to readable plain text."""
    if not raw:
        return ""
    text = _BLOCK_RE.sub("\n", raw)
    text = _TAG_RE.sub("", text)
    text = html.unescape(text)
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n\n", text)
    return text.strip()


def _matches_query(posting: JobPosting, query: str) -> bool:
    """Loose keyword filter for providers without server-side search:
    at least 60% of the query words must appear in the title or tags."""
    words = [w for w in _norm(query).split() if len(w) > 1]
    if not words:
        return True
    haystack = _norm(f"{posting.title} {' '.join(posting.tags)}")
    hits = sum(w in haystack for w in words)
    return hits >= max(1, math.ceil(len(words) * 0.6))


def _salary_range(lo, hi, currency: str = "") -> str:
    def fmt(v):
        return f"{currency}{int(v):,}"

    if lo and hi and int(lo) != int(hi):
        return f"{fmt(lo)} - {fmt(hi)}"
    if lo or hi:
        return fmt(lo or hi)
    return ""


class JobProvider:
    name: str = "base"

    @property
    def enabled(self) -> bool:
        return True

    async def search(
        self, client: httpx.AsyncClient, query: str, location: Optional[str], limit: int
    ) -> List[JobPosting]:
        raise NotImplementedError


class RemotiveProvider(JobProvider):
    name = "Remotive"
    url = "https://remotive.com/api/remote-jobs"

    async def search(self, client, query, location, limit):
        r = await client.get(self.url, params={"search": query, "limit": limit})
        r.raise_for_status()
        out = []
        for j in r.json().get("jobs", [])[:limit]:
            out.append(
                JobPosting(
                    title=j.get("title", ""),
                    company=j.get("company_name", ""),
                    url=j.get("url", ""),
                    source=self.name,
                    description=html_to_text(j.get("description", "")),
                    location=j.get("candidate_required_location") or "Remote",
                    remote=True,
                    job_type=(j.get("job_type") or "").replace("_", " ").title(),
                    salary=j.get("salary") or "",
                    posted_at=j.get("publication_date") or "",
                    tags=list(j.get("tags") or []),
                )
            )
        return out


class ArbeitnowProvider(JobProvider):
    name = "Arbeitnow"
    url = "https://www.arbeitnow.com/api/job-board-api"

    async def search(self, client, query, location, limit):
        r = await client.get(self.url)
        r.raise_for_status()
        out = []
        for j in r.json().get("data", []):
            p = JobPosting(
                title=j.get("title", ""),
                company=j.get("company_name", ""),
                url=j.get("url", ""),
                source=self.name,
                description=html_to_text(j.get("description", "")),
                location=j.get("location") or ("Remote" if j.get("remote") else ""),
                remote=bool(j.get("remote")),
                job_type=", ".join(j.get("job_types") or []),
                posted_at=str(j.get("created_at") or ""),
                tags=list(j.get("tags") or []),
            )
            if not _matches_query(p, query):
                continue
            if location and not p.remote and _norm(location) not in _norm(p.location):
                continue
            out.append(p)
            if len(out) >= limit:
                break
        return out


class AdzunaProvider(JobProvider):
    name = "Adzuna"

    def __init__(self, app_id: Optional[str], app_key: Optional[str], country: str = "us"):
        self.app_id, self.app_key, self.country = app_id, app_key, country

    @property
    def enabled(self) -> bool:
        return bool(self.app_id and self.app_key)

    async def search(self, client, query, location, limit):
        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "what": query,
            "results_per_page": limit,
            "content-type": "application/json",
        }
        if location:
            params["where"] = location
        r = await client.get(
            f"https://api.adzuna.com/v1/api/jobs/{self.country}/search/1", params=params
        )
        r.raise_for_status()
        out = []
        for j in r.json().get("results", [])[:limit]:
            out.append(
                JobPosting(
                    title=html_to_text(j.get("title", "")),
                    company=(j.get("company") or {}).get("display_name", ""),
                    url=j.get("redirect_url", ""),
                    source=self.name,
                    description=html_to_text(j.get("description", "")),
                    location=(j.get("location") or {}).get("display_name", ""),
                    job_type=(j.get("contract_time") or "").replace("_", " ").title(),
                    salary=_salary_range(j.get("salary_min"), j.get("salary_max")),
                    posted_at=j.get("created") or "",
                )
            )
        return out


class JSearchProvider(JobProvider):
    name = "JSearch"
    url = "https://jsearch.p.rapidapi.com/search"

    def __init__(self, api_key: Optional[str]):
        self.api_key = api_key

    @property
    def enabled(self) -> bool:
        return bool(self.api_key)

    async def search(self, client, query, location, limit):
        q = f"{query} in {location}" if location else query
        r = await client.get(
            self.url,
            params={"query": q, "page": 1, "num_pages": 1},
            headers={
                "X-RapidAPI-Key": self.api_key,
                "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
            },
        )
        r.raise_for_status()
        out = []
        for j in r.json().get("data", [])[:limit]:
            loc = ", ".join(x for x in [j.get("job_city"), j.get("job_country")] if x)
            out.append(
                JobPosting(
                    title=j.get("job_title", ""),
                    company=j.get("employer_name", ""),
                    url=j.get("job_apply_link") or j.get("job_google_link") or "",
                    source=self.name,
                    description=j.get("job_description", ""),
                    location=loc or ("Remote" if j.get("job_is_remote") else ""),
                    remote=bool(j.get("job_is_remote")),
                    job_type=(j.get("job_employment_type") or "").replace("_", " ").title(),
                    salary=_salary_range(
                        j.get("job_min_salary"), j.get("job_max_salary"),
                        "$" if j.get("job_salary_currency") == "USD" else "",
                    ),
                    posted_at=j.get("job_posted_at_datetime_utc") or "",
                )
            )
        return out


def default_providers() -> List[JobProvider]:
    from app.config import get_settings

    s = get_settings()
    return [
        AdzunaProvider(s.adzuna_app_id, s.adzuna_app_key, s.adzuna_country),
        JSearchProvider(s.jsearch_api_key),
        RemotiveProvider(),
        ArbeitnowProvider(),
    ]


async def search_jobs(
    query: str,
    location: Optional[str] = None,
    limit_per_source: int = 15,
    providers: Optional[List[JobProvider]] = None,
) -> List[JobPosting]:
    """Query all enabled providers concurrently, merge and de-duplicate results.

    A failing provider is logged and skipped so one outage never breaks a search.
    """
    providers = [p for p in (providers or default_providers()) if p.enabled]
    async with httpx.AsyncClient(
        timeout=TIMEOUT, headers={"User-Agent": USER_AGENT}, follow_redirects=True
    ) as client:
        results = await asyncio.gather(
            *(p.search(client, query, location, limit_per_source) for p in providers),
            return_exceptions=True,
        )

    seen, merged = set(), []
    for provider, res in zip(providers, results):
        if isinstance(res, Exception):
            logger.warning("Job provider %s failed: %s", provider.name, res)
            continue
        for posting in res:
            if not posting.url or not posting.title or posting.fingerprint in seen:
                continue
            seen.add(posting.fingerprint)
            merged.append(posting)
    return merged
