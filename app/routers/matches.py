from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_user
from app.models import CoverLetter, Match, Resume, Search, User
from app.ratelimit import ai_limit
from app.routers.searches import application_statuses, match_out
from app.schemas import CoverLetterEdit, CoverLetterIn, CoverLetterOut, MatchOut, RefineIn
from app.services import ai
from app.services.llm import LLMUnavailable

router = APIRouter(prefix="/api", tags=["ai"])


def _owned_match(db: Session, user: User, match_id: str) -> Match:
    m = db.get(Match, match_id)
    if not m or m.search.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    return m


def _cv_text(db: Session, m: Match) -> str:
    resume = db.get(Resume, m.search.resume_id) if m.search.resume_id else None
    if not resume:
        raise HTTPException(status.HTTP_409_CONFLICT, "The CV used for this search was deleted")
    return resume.text


def _owned_letter(db: Session, user: User, letter_id: str) -> CoverLetter:
    cl = db.get(CoverLetter, letter_id)
    if not cl or cl.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cover letter not found")
    return cl


async def _ai(call):
    try:
        return await call
    except LLMUnavailable as e:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(e))


@router.get("/matches/{match_id}", response_model=MatchOut)
def get_match(match_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return match_out(_owned_match(db, user, match_id), application_statuses(db, user))


@router.post("/matches/{match_id}/insights", response_model=MatchOut, dependencies=[Depends(ai_limit)])
async def insights(match_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    m = _owned_match(db, user, match_id)
    if not m.insights:
        result = await _ai(ai.job_insights(
            _cv_text(db, m), m.job.title, m.job.company, m.job.description or "",
            {"score": m.score, "matched_skills": m.matched_skills, "missing_skills": m.missing_skills},
        ))
        m.insights = result.model_dump()
        db.commit()
    return match_out(m, application_statuses(db, user))


@router.post("/matches/{match_id}/cv-suggestions", response_model=MatchOut, dependencies=[Depends(ai_limit)])
async def cv_suggestions(match_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    m = _owned_match(db, user, match_id)
    if not m.cv_suggestions:
        result = await _ai(ai.cv_suggestions(
            _cv_text(db, m), m.job.title, m.job.company, m.job.description or "", m.missing_skills
        ))
        m.cv_suggestions = result.model_dump()
        db.commit()
    return match_out(m, application_statuses(db, user))


@router.post("/matches/{match_id}/interview-prep", response_model=MatchOut, dependencies=[Depends(ai_limit)])
async def interview_prep(match_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    m = _owned_match(db, user, match_id)
    if not m.interview_prep:
        result = await _ai(ai.interview_prep(_cv_text(db, m), m.job.title, m.job.company, m.job.description or ""))
        m.interview_prep = result.model_dump()
        db.commit()
    return match_out(m, application_statuses(db, user))


@router.post("/matches/{match_id}/cover-letters", response_model=CoverLetterOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(ai_limit)])
async def create_cover_letter(
    match_id: str, body: CoverLetterIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    m = _owned_match(db, user, match_id)
    content = await _ai(ai.cover_letter(
        _cv_text(db, m), m.job.title, m.job.company, m.job.description or "", body.tone, body.words
    ))
    cl = CoverLetter(user_id=user.id, job_id=m.job_id, content=content, tone=body.tone)
    db.add(cl)
    db.commit()
    db.refresh(cl)
    return cl


@router.get("/jobs/{job_id}/cover-letters", response_model=List[CoverLetterOut])
def list_cover_letters(job_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(CoverLetter)
        .filter(CoverLetter.user_id == user.id, CoverLetter.job_id == job_id)
        .order_by(CoverLetter.created_at.desc())
        .all()
    )


@router.post("/cover-letters/{letter_id}/refine", response_model=CoverLetterOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(ai_limit)])
async def refine(letter_id: str, body: RefineIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cl = _owned_letter(db, user, letter_id)
    content = await _ai(ai.refine_cover_letter(cl.content, body.instructions))
    new = CoverLetter(user_id=user.id, job_id=cl.job_id, content=content, tone=cl.tone,
                      version=cl.version + 1, parent_id=cl.id)
    db.add(new)
    db.commit()
    db.refresh(new)
    return new


@router.put("/cover-letters/{letter_id}", response_model=CoverLetterOut)
def edit(letter_id: str, body: CoverLetterEdit, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cl = _owned_letter(db, user, letter_id)
    cl.content = body.content
    db.commit()
    db.refresh(cl)
    return cl
