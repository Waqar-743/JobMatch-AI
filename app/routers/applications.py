from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_user
from app.models import APPLICATION_STATUSES, Application, Job, Match, User
from app.schemas import ApplicationIn, ApplicationOut, ApplicationStats, ApplicationUpdate

router = APIRouter(prefix="/api/applications", tags=["applications"])


def _out(a: Application) -> ApplicationOut:
    out = ApplicationOut.model_validate(a)
    out.score = a.match.score if a.match else None
    return out


def _owned(db: Session, user: User, app_id: str) -> Application:
    a = db.get(Application, app_id)
    if not a or a.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")
    return a


def _set_status(a: Application, new_status: str) -> None:
    a.status = new_status
    if new_status in ("applied", "interview", "offer") and a.applied_at is None:
        a.applied_at = datetime.now(timezone.utc)


@router.post("", response_model=ApplicationOut)
def track(body: ApplicationIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Add a job to the board, or update its status if already tracked."""
    if not db.get(Job, body.job_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    match = db.get(Match, body.match_id) if body.match_id else None
    if match and (match.search.user_id != user.id or match.job_id != body.job_id):
        match = None
    a = db.query(Application).filter_by(user_id=user.id, job_id=body.job_id).first()
    if a is None:
        a = Application(user_id=user.id, job_id=body.job_id)
        db.add(a)
    if match:
        a.match_id = match.id
    if body.notes is not None:
        a.notes = body.notes
    _set_status(a, body.status)
    db.commit()
    db.refresh(a)
    return _out(a)


@router.get("", response_model=List[ApplicationOut])
def list_applications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Application).filter_by(user_id=user.id).order_by(Application.updated_at.desc()).all()
    return [_out(a) for a in rows]


@router.get("/stats", response_model=ApplicationStats)
def stats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Application).filter_by(user_id=user.id).all()
    by_status = {s: 0 for s in APPLICATION_STATUSES}
    for a in rows:
        by_status[a.status] = by_status.get(a.status, 0) + 1
    applied = [a for a in rows if a.applied_at is not None]
    responded = [a for a in applied if a.status in ("interview", "offer")]
    now = datetime.now(timezone.utc)
    due = sum(
        1 for a in rows
        if a.follow_up_at and a.status not in ("offer", "rejected")
        and (a.follow_up_at if a.follow_up_at.tzinfo else a.follow_up_at.replace(tzinfo=timezone.utc)) <= now
    )
    return ApplicationStats(
        total=len(rows),
        by_status=by_status,
        response_rate=round(100 * len(responded) / len(applied)) if applied else None,
        follow_ups_due=due,
    )


@router.patch("/{app_id}", response_model=ApplicationOut)
def update(app_id: str, body: ApplicationUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _owned(db, user, app_id)
    data = body.model_dump(exclude_unset=True)
    if data.get("status"):
        _set_status(a, data.pop("status"))
    for field, value in data.items():
        setattr(a, field, value)
    db.commit()
    db.refresh(a)
    return _out(a)


@router.delete("/{app_id}", status_code=status.HTTP_204_NO_CONTENT)
def untrack(app_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(_owned(db, user, app_id))
    db.commit()
