"""Request/response schemas."""
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- Auth ----
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: Optional[str] = Field(None, max_length=255)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORM):
    id: str
    email: str
    full_name: Optional[str]
    default_location: Optional[str]
    remote_only: bool
    min_match_score: int
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=255)
    default_location: Optional[str] = Field(None, max_length=255)
    remote_only: Optional[bool] = None
    min_match_score: Optional[int] = Field(None, ge=0, le=100)


# ---- Resumes ----
class ResumeOut(ORM):
    id: str
    filename: str
    skills: List[str]
    created_at: datetime
    characters: int = 0


class RoleSuggestionsOut(BaseModel):
    roles: List[str]


# ---- Searches ----
class SearchIn(BaseModel):
    query: str = Field(min_length=2, max_length=200)
    location: Optional[str] = Field(None, max_length=200)
    remote_only: bool = False
    resume_id: Optional[str] = None  # defaults to the latest CV


class JobOut(ORM):
    id: str
    source: str
    url: str
    title: str
    company: str
    location: Optional[str]
    remote: bool
    job_type: Optional[str]
    salary: Optional[str]
    description: Optional[str]
    posted_at: Optional[str]


class MatchOut(ORM):
    id: str
    rank: int
    score: int
    breakdown: Dict[str, Optional[int]]
    matched_skills: List[str]
    missing_skills: List[str]
    evidence: Dict[str, str]
    insights: Optional[Dict[str, Any]] = None
    cv_suggestions: Optional[Dict[str, Any]] = None
    interview_prep: Optional[Dict[str, Any]] = None
    job: JobOut
    application_status: Optional[str] = None


class SearchSummary(ORM):
    id: str
    query: str
    location: Optional[str]
    remote_only: bool
    status: str
    error: Optional[str]
    created_at: datetime
    completed_at: Optional[datetime]
    match_count: int = 0
    best_score: Optional[int] = None


class SearchDetail(SearchSummary):
    events: List[Dict[str, Any]]
    matches: List[MatchOut] = []


# ---- AI content ----
class CoverLetterIn(BaseModel):
    tone: Literal["professional", "enthusiastic", "concise", "friendly"] = "professional"
    words: int = Field(300, ge=120, le=500)


class RefineIn(BaseModel):
    instructions: str = Field(min_length=3, max_length=1000)


class CoverLetterEdit(BaseModel):
    content: str = Field(min_length=20, max_length=10000)


class CoverLetterOut(ORM):
    id: str
    job_id: str
    content: str
    tone: Optional[str]
    version: int
    parent_id: Optional[str]
    created_at: datetime


# ---- Applications (tracker board) ----
ApplicationStatus = Literal["saved", "applied", "interview", "offer", "rejected"]


class ApplicationIn(BaseModel):
    job_id: str
    match_id: Optional[str] = None
    status: ApplicationStatus = "saved"
    notes: Optional[str] = Field(None, max_length=5000)


class ApplicationUpdate(BaseModel):
    status: Optional[ApplicationStatus] = None
    notes: Optional[str] = Field(None, max_length=5000)
    follow_up_at: Optional[datetime] = None


class ApplicationOut(ORM):
    id: str
    status: str
    notes: Optional[str]
    applied_at: Optional[datetime]
    follow_up_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    match_id: Optional[str]
    score: Optional[int] = None
    job: JobOut


class ApplicationStats(BaseModel):
    total: int
    by_status: Dict[str, int]
    response_rate: Optional[int]  # % of applied that reached interview/offer
    follow_ups_due: int
