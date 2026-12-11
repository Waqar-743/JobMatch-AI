"""Search pipeline: fetch real jobs -> score against the CV -> store ranked matches."""
from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from typing import List

from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Job, Match, Resume, Search
from app.services import job_sources, progress
from app.services.matching import match as score_match

logger = logging.getLogger(__name__)

MAX_MATCHES = 40


def _emit(db: Session, search: Search, stage: str, message: str, **extra) -> None:
    event = {"stage": stage, "message": message, "at": datetime.now(timezone.utc).isoformat(), **extra}
    search.events = [*(search.events or []), event]
    db.commit()
    progress.publish(search.id, {**event, "status": search.status})


def _upsert_jobs(db: Session, postings: List[job_sources.JobPosting]) -> List[Job]:
    fps = [p.fingerprint for p in postings]
    existing = {j.fingerprint: j for j in db.query(Job).filter(Job.fingerprint.in_(fps)).all()}
    jobs = []
    for p in postings:
        job = existing.get(p.fingerprint)
        if job is None:
            job = Job(fingerprint=p.fingerprint)
            db.add(job)
            existing[p.fingerprint] = job
        job.source, job.url, job.title, job.company = p.source, p.url, p.title[:500], p.company[:255]
        job.location, job.remote, job.job_type = p.location[:255], p.remote, p.job_type[:100]
        job.salary, job.description, job.posted_at = p.salary[:100], p.description, p.posted_at[:50]
        jobs.append(job)
    db.commit()
    return jobs


def _score_all(cv_text: str, cv_skills: set, query: str, jobs: List[Job]):
    corpus = [f"{j.title}\n{j.description or ''}" for j in jobs]
    return [
        (job, score_match(cv_text, job.title, job.description or "", query, corpus, cv_skills))
        for job in jobs
    ]


async def run_search(search_id: str) -> None:
    db = SessionLocal()
    try:
        search = db.get(Search, search_id)
        if search is None:
            return
        resume = db.get(Resume, search.resume_id) if search.resume_id else None
        if resume is None:
            raise RuntimeError("The CV for this search no longer exists.")

        search.status = "running"
        _emit(db, search, "fetch", f"Searching job boards for “{search.query}”…")

        postings = await job_sources.search_jobs(search.query, search.location)
        if search.remote_only:
            postings = [p for p in postings if p.remote or "remote" in p.location.lower()]
        sources = sorted({p.source for p in postings})
        _emit(db, search, "fetched", f"Found {len(postings)} live postings"
              + (f" from {', '.join(sources)}" if sources else ""), count=len(postings))

        if not postings:
            search.status = "completed"
            search.completed_at = datetime.now(timezone.utc)
            _emit(db, search, "done", "No postings matched this search. Try a broader title or location.", count=0)
            return

        jobs = _upsert_jobs(db, postings)
        _emit(db, search, "score", f"Scoring {len(jobs)} jobs against your CV…")
        scored = await asyncio.to_thread(_score_all, resume.text, set(resume.skills or []), search.query, jobs)
        scored.sort(key=lambda x: x[1].score, reverse=True)

        for rank, (job, result) in enumerate(scored[:MAX_MATCHES], start=1):
            db.add(Match(
                search_id=search.id, job_id=job.id, rank=rank, score=result.score,
                breakdown=result.breakdown, matched_skills=result.matched_skills,
                missing_skills=result.missing_skills, evidence=result.evidence,
            ))
        search.status = "completed"
        search.completed_at = datetime.now(timezone.utc)
        db.commit()
        top = scored[0][1].score
        _emit(db, search, "done", f"Done. {min(len(scored), MAX_MATCHES)} jobs ranked; best match {top}%.",
              count=min(len(scored), MAX_MATCHES))
    except Exception as e:  # noqa: BLE001 - any failure must be recorded on the search
        logger.exception("Search %s failed", search_id)
        db.rollback()
        search = db.get(Search, search_id)
        if search is not None:
            search.status = "failed"
            search.error = str(e) or "Unexpected error"
            search.completed_at = datetime.now(timezone.utc)
            _emit(db, search, "error", "The search failed. Please try again.")
    finally:
        db.close()


def fail_interrupted_searches() -> None:
    """Searches left running by a server restart can never finish: mark them failed."""
    with SessionLocal() as db:
        for s in db.query(Search).filter(Search.status.in_(["queued", "running"])).all():
            s.status, s.error = "failed", "Interrupted by a server restart. Please run it again."
        db.commit()
