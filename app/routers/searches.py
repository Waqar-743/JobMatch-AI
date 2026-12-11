import asyncio
from datetime import datetime, timedelta, timezone
from typing import Dict, List

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.db import SessionLocal, get_db
from app.deps import get_current_user
from app.models import Application, Match, Resume, Search, User
from app.schemas import MatchOut, SearchDetail, SearchIn, SearchSummary
from app.ratelimit import search_limit
from app.security import decode_access_token
from app.services import pipeline, progress

router = APIRouter(prefix="/api/searches", tags=["searches"])
ws_router = APIRouter(tags=["searches"])

ACTIVE_STATES = ("queued", "running")


def get_owned_search(db: Session, user: User, search_id: str) -> Search:
    s = db.get(Search, search_id)
    if not s or s.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Search not found")
    return s


def _summary(s: Search) -> SearchSummary:
    out = SearchSummary.model_validate(s)
    out.match_count = len(s.matches)
    out.best_score = s.matches[0].score if s.matches else None
    return out


def match_out(m: Match, statuses: Dict[str, str]) -> MatchOut:
    out = MatchOut.model_validate(m)
    out.application_status = statuses.get(m.job_id)
    return out


def application_statuses(db: Session, user: User) -> Dict[str, str]:
    return dict(db.query(Application.job_id, Application.status).filter(Application.user_id == user.id).all())


@router.post("", response_model=SearchSummary, status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(search_limit)])
def create_search(
    body: SearchIn,
    background: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if body.resume_id:
        resume = db.get(Resume, body.resume_id)
        if not resume or resume.user_id != user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "CV not found")
    else:
        resume = db.query(Resume).filter(Resume.user_id == user.id).order_by(Resume.created_at.desc()).first()
        if not resume:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Upload your CV before searching")

    recent = datetime.now(timezone.utc) - timedelta(minutes=10)
    running = (
        db.query(Search)
        .filter(Search.user_id == user.id, Search.status.in_(ACTIVE_STATES), Search.created_at > recent)
        .count()
    )
    if running:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "A search is already running. Please wait for it to finish.")

    search = Search(
        user_id=user.id,
        resume_id=resume.id,
        query=body.query.strip(),
        location=(body.location or user.default_location or "").strip() or None,
        remote_only=body.remote_only or user.remote_only,
    )
    db.add(search)
    db.commit()
    db.refresh(search)
    background.add_task(pipeline.run_search, search.id)
    return _summary(search)


@router.get("", response_model=List[SearchSummary])
def list_searches(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Search).filter(Search.user_id == user.id).order_by(Search.created_at.desc()).limit(50).all()
    return [_summary(s) for s in rows]


@router.get("/{search_id}", response_model=SearchDetail)
def get_search(
    search_id: str,
    min_score: int = Query(0, ge=0, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = get_owned_search(db, user, search_id)
    statuses = application_statuses(db, user)
    out = SearchDetail.model_validate({**_summary(s).model_dump(), "events": s.events or [], "matches": []})
    out.matches = [match_out(m, statuses) for m in s.matches if m.score >= min_score]
    return out


@router.delete("/{search_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_search(search_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = get_owned_search(db, user, search_id)
    if s.status in ACTIVE_STATES:
        raise HTTPException(status.HTTP_409_CONFLICT, "Wait for the search to finish before deleting it")
    db.delete(s)
    db.commit()


@ws_router.websocket("/ws/searches/{search_id}")
async def search_progress(websocket: WebSocket, search_id: str, token: str = Query("")):
    """Streams progress events. Auth via ?token=<access token> (browsers can't set headers)."""
    user_id = decode_access_token(token)
    with SessionLocal() as db:
        search = db.get(Search, search_id)
        if not user_id or not search or search.user_id != user_id:
            await websocket.close(code=4401)
            return
        queue = progress.subscribe(search_id)  # subscribe before reading history: no gaps
        history, state = list(search.events or []), search.status

    await websocket.accept()
    try:
        for event in history:
            await websocket.send_json({**event, "status": state})
        if state not in ACTIVE_STATES:
            return
        while True:
            try:
                event = await asyncio.wait_for(queue.get(), timeout=25)
            except asyncio.TimeoutError:
                await websocket.send_json({"stage": "ping"})
                continue
            await websocket.send_json(event)
            if event.get("status") not in ACTIVE_STATES:
                return
    except WebSocketDisconnect:
        pass
    finally:
        progress.unsubscribe(search_id, queue)
        try:
            await websocket.close()
        except RuntimeError:
            pass
