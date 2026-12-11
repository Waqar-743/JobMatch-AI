import os
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.deps import get_current_user
from app.models import Resume, User
from app.schemas import ResumeOut, RoleSuggestionsOut
from app.ratelimit import ai_limit, upload_limit
from app.services import ai
from app.services.file_service import FileService
from app.services.llm import LLMUnavailable
from app.services.skills import extract_skills

router = APIRouter(prefix="/api/resumes", tags=["resumes"])

ALLOWED = {".pdf": b"%PDF", ".docx": b"PK", ".txt": None, ".tex": None}


def _out(r: Resume) -> ResumeOut:
    out = ResumeOut.model_validate(r)
    out.characters = len(r.text)
    return out


def get_owned_resume(db: Session, user: User, resume_id: str) -> Resume:
    r = db.get(Resume, resume_id)
    if not r or r.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "CV not found")
    return r


@router.post("", response_model=ResumeOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(upload_limit)])
async def upload(file: UploadFile = File(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    filename = os.path.basename(file.filename or "cv")
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Upload a PDF, DOCX or TXT file")

    limit = get_settings().max_upload_mb * 1024 * 1024
    content = await file.read(limit + 1)
    if len(content) > limit:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, f"File is larger than {get_settings().max_upload_mb} MB")
    magic = ALLOWED[ext]
    if magic and not content.startswith(magic):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "File content does not match its extension")

    try:
        text = FileService.extract_text(content, filename)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if len(text.strip()) < 100:
        raise HTTPException(
            422,
            "We couldn't read enough text from this file. If it's a scanned PDF, export it as a text PDF or DOCX.",
        )

    resume = Resume(user_id=user.id, filename=filename, text=text, skills=sorted(extract_skills(text)))
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return _out(resume)


@router.get("", response_model=List[ResumeOut])
def list_resumes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Resume).filter(Resume.user_id == user.id).order_by(Resume.created_at.desc()).all()
    return [_out(r) for r in rows]


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(resume_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(get_owned_resume(db, user, resume_id))
    db.commit()


@router.post("/{resume_id}/suggest-roles", response_model=RoleSuggestionsOut, dependencies=[Depends(ai_limit)])
async def suggest_roles(resume_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    resume = get_owned_resume(db, user, resume_id)
    try:
        result = await ai.suggest_roles(resume.text)
    except LLMUnavailable as e:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(e))
    return RoleSuggestionsOut(roles=result.roles)
