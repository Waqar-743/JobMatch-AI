"""Privacy controls: export all personal data, or delete the account entirely."""
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_user
from app.models import User
from app.security import verify_password

router = APIRouter(prefix="/api/account", tags=["account"])


class DeleteAccountIn(BaseModel):
    password: str


def _iso(dt):
    return dt.isoformat() if dt else None


@router.get("/export")
def export_data(user: User = Depends(get_current_user)):
    return {
        "user": {"email": user.email, "full_name": user.full_name, "created_at": _iso(user.created_at),
                 "default_location": user.default_location, "remote_only": user.remote_only},
        "cvs": [{"filename": r.filename, "text": r.text, "skills": r.skills, "uploaded_at": _iso(r.created_at)}
                for r in user.resumes],
        "searches": [{"query": s.query, "location": s.location, "status": s.status, "created_at": _iso(s.created_at),
                      "matches": [{"title": m.job.title, "company": m.job.company, "url": m.job.url, "score": m.score}
                                  for m in s.matches]} for s in user.searches],
        "applications": [{"title": a.job.title, "company": a.job.company, "url": a.job.url, "status": a.status,
                          "notes": a.notes, "applied_at": _iso(a.applied_at)} for a in user.applications],
        "cover_letters": [{"job_id": c.job_id, "content": c.content, "version": c.version,
                           "created_at": _iso(c.created_at)} for c in user.cover_letters],
    }


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(body: DeleteAccountIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Password is incorrect")
    db.delete(user)  # cascades to CVs, searches, matches, applications, cover letters
    db.commit()
