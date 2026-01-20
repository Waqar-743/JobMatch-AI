from sqlalchemy import Column, Integer, String, Text, Float, DateTime, ForeignKey, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

Base = declarative_base()

class UserSession(Base):
    __tablename__ = "user_sessions"
    
    session_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_email = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    status = Column(String) # 'active', 'completed', 'archived', 'failed'
    
    resumes = relationship("Resume", back_populates="session")
    job_searches = relationship("JobSearch", back_populates="session")
    match_analyses = relationship("MatchAnalysis", back_populates="session")
    cover_letters = relationship("CoverLetter", back_populates="session")
    agent_logs = relationship("AgentLog", back_populates="session")
    job_applications = relationship("JobApplication", back_populates="session")
    settings = relationship("UserSettings", back_populates="session", uselist=False)

class Resume(Base):
    __tablename__ = "resumes"
    
    cv_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("user_sessions.session_id"))
    filename = Column(String)
    raw_text = Column(Text)
    optimized_text = Column(Text, nullable=True)
    parsed_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    session = relationship("UserSession", back_populates="resumes")

class JobSearch(Base):
    __tablename__ = "job_searches"
    
    search_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("user_sessions.session_id"))
    query = Column(String)
    location = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    session = relationship("UserSession", back_populates="job_searches")
    jobs = relationship("Job", back_populates="search")

class Job(Base):
    __tablename__ = "jobs"
    
    job_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    search_id = Column(String, ForeignKey("job_searches.search_id"))
    title = Column(String)
    company = Column(String)
    location = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    url = Column(String, nullable=True)
    salary = Column(String, nullable=True)
    type = Column(String, nullable=True) # Full-time, Contract, etc.
    
    search = relationship("JobSearch", back_populates="jobs")
    applications = relationship("JobApplication", back_populates="job")

class MatchAnalysis(Base):
    __tablename__ = "match_analysis"
    
    analysis_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("user_sessions.session_id"))
    cv_id = Column(String, ForeignKey("resumes.cv_id"))
    search_id = Column(String, ForeignKey("job_searches.search_id"))
    job_id = Column(String, ForeignKey("jobs.job_id"))
    match_score = Column(Integer)
    strengths = Column(JSON)
    gaps = Column(JSON)
    recommendations = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    session = relationship("UserSession", back_populates="match_analyses")

class CoverLetter(Base):
    __tablename__ = "cover_letters"
    
    cover_letter_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("user_sessions.session_id"))
    cv_id = Column(String, ForeignKey("resumes.cv_id"))
    job_id = Column(String, ForeignKey("jobs.job_id"))
    content = Column(Text)
    version = Column(Integer, default=1)
    parent_id = Column(String, ForeignKey("cover_letters.cover_letter_id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    session = relationship("UserSession", back_populates="cover_letters")

class AgentLog(Base):
    __tablename__ = "agent_logs"
    
    log_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("user_sessions.session_id"))
    agent_name = Column(String)
    action = Column(String)
    message = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    session = relationship("UserSession", back_populates="agent_logs")

class JobApplication(Base):
    __tablename__ = "job_applications"
    
    application_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("user_sessions.session_id"))
    job_id = Column(String, ForeignKey("jobs.job_id"))
    cover_letter_id = Column(String, ForeignKey("cover_letters.cover_letter_id"), nullable=True)
    status = Column(String, default="pending")  # pending, applied, interview, rejected, accepted
    applied_at = Column(DateTime, default=datetime.utcnow)
    notes = Column(Text, nullable=True)
    
    session = relationship("UserSession", back_populates="job_applications")
    job = relationship("Job", back_populates="applications")
    cover_letter = relationship("CoverLetter")

class UserSettings(Base):
    __tablename__ = "user_settings"
    
    settings_id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("user_sessions.session_id"), unique=True)
    default_location = Column(String, nullable=True)
    job_alerts_enabled = Column(String, default="true")
    email_notifications = Column(String, default="true")
    preferred_job_types = Column(JSON, nullable=True)  # ["Full-time", "Remote", etc.]
    min_match_score = Column(Integer, default=70)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    session = relationship("UserSession", back_populates="settings")
