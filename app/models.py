"""Database models (v2): user accounts own all data."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=True)
    # Preferences
    default_location = Column(String(255), nullable=True)
    remote_only = Column(Boolean, default=False, nullable=False)
    min_match_score = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)

    resumes = relationship("Resume", back_populates="user", cascade="all, delete-orphan")
    searches = relationship("Search", back_populates="user", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="user", cascade="all, delete-orphan")
    cover_letters = relationship("CoverLetter", back_populates="user", cascade="all, delete-orphan")


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    text = Column(Text, nullable=False)
    skills = Column(JSON, default=list, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)

    user = relationship("User", back_populates="resumes")


class Job(Base):
    """A real job posting from a job-board API. Shared across users."""

    __tablename__ = "jobs"

    id = Column(String(36), primary_key=True, default=_uuid)
    fingerprint = Column(String(40), unique=True, nullable=False, index=True)
    source = Column(String(50), nullable=False)
    url = Column(Text, nullable=False)
    title = Column(String(500), nullable=False)
    company = Column(String(255), nullable=False, default="")
    location = Column(String(255), nullable=True)
    remote = Column(Boolean, default=False, nullable=False)
    job_type = Column(String(100), nullable=True)
    salary = Column(String(100), nullable=True)
    description = Column(Text, nullable=True)
    posted_at = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)


class Search(Base):
    __tablename__ = "searches"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id = Column(String(36), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)
    query = Column(String(255), nullable=False)
    location = Column(String(255), nullable=True)
    remote_only = Column(Boolean, default=False, nullable=False)
    status = Column(String(20), default="queued", nullable=False)  # queued|running|completed|failed
    error = Column(Text, nullable=True)
    events = Column(JSON, default=list, nullable=False)  # progress log
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="searches")
    matches = relationship(
        "Match", back_populates="search", cascade="all, delete-orphan", order_by="Match.rank"
    )


class Match(Base):
    """Result of scoring one job against the CV used in a search."""

    __tablename__ = "matches"
    __table_args__ = (UniqueConstraint("search_id", "job_id"),)

    id = Column(String(36), primary_key=True, default=_uuid)
    search_id = Column(String(36), ForeignKey("searches.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    rank = Column(Integer, nullable=False, default=0)
    score = Column(Integer, nullable=False)
    breakdown = Column(JSON, nullable=False, default=dict)
    matched_skills = Column(JSON, nullable=False, default=list)
    missing_skills = Column(JSON, nullable=False, default=list)
    evidence = Column(JSON, nullable=False, default=dict)
    insights = Column(JSON, nullable=True)  # AI narrative, generated on demand
    cv_suggestions = Column(JSON, nullable=True)
    interview_prep = Column(JSON, nullable=True)

    search = relationship("Search", back_populates="matches")
    job = relationship("Job")


class CoverLetter(Base):
    __tablename__ = "cover_letters"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    content = Column(Text, nullable=False)
    tone = Column(String(30), nullable=True)
    version = Column(Integer, default=1, nullable=False)
    parent_id = Column(String(36), ForeignKey("cover_letters.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)

    user = relationship("User", back_populates="cover_letters")


APPLICATION_STATUSES = ("saved", "applied", "interview", "offer", "rejected")


class Application(Base):
    """A job the user is tracking on their board."""

    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("user_id", "job_id"),)

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    match_id = Column(String(36), ForeignKey("matches.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(20), default="saved", nullable=False)
    notes = Column(Text, nullable=True)
    applied_at = Column(DateTime(timezone=True), nullable=True)
    follow_up_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    user = relationship("User", back_populates="applications")
    job = relationship("Job")
    match = relationship("Match")
