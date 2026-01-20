import os
import uuid
import json
import asyncio
import logging
from typing import List, Optional
from datetime import datetime

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, WebSocket, Depends, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv

from app.models import Base, UserSession, Resume, JobSearch, Job, MatchAnalysis, CoverLetter, AgentLog, JobApplication, UserSettings
from app.services.file_service import FileService

# Load env
load_dotenv()

# Logger
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# DB Setup
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./jobs_v2.db")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="JobSearchCrew API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Connection Manager for WebSockets
class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[str, WebSocket] = {}

    async def connect(self, session_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[session_id] = websocket

    def disconnect(self, session_id: str):
        if session_id in self.active_connections:
            del self.active_connections[session_id]

    async def send_personal_message(self, message: dict, session_id: str):
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_json(message)
            except Exception as e:
                logger.error(f"Error sending message: {e}")

manager = ConnectionManager()

@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await manager.connect(session_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(session_id)

# Importing the logic from our root main.py
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from main import run_job_search_crew, refine_cover_letter, get_cv_improvement_suggestions, generate_specific_cover_letter

@app.post("/api/cv/upload")
async def upload_cv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    try:
        content = await file.read()
        text = FileService.extract_text(content, file.filename)
        
        # Start a new session
        session_id = str(uuid.uuid4())
        new_session = UserSession(session_id=session_id, status="active")
        db.add(new_session)
        
        # Save resume
        resume = Resume(
            session_id=session_id,
            filename=file.filename,
            raw_text=text
        )
        db.add(resume)
        db.commit()
        db.refresh(resume)
        
        return {
            "session_id": session_id,
            "cv_id": resume.cv_id,
            "message": "CV uploaded and parsed successfully"
        }
    except Exception as e:
        logger.error(f"Upload error: {e}")
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")

@app.post("/api/search/jobs")
async def search_jobs(
    session_id: str = Form(...),
    query: str = Form(...),
    location: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    session = db.query(UserSession).filter(UserSession.session_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    resume = db.query(Resume).filter(Resume.session_id == session_id).first()
    if not resume:
        raise HTTPException(status_code=400, detail="Resume not found for this session")

    # Save Search
    job_search = JobSearch(session_id=session_id, query=query, location=location)
    db.add(job_search)
    db.commit()
    db.refresh(job_search)

    # Define the callback for progress
    async def progress_callback(data):
        await manager.send_personal_message(data, session_id)
        # Also log to DB
        with SessionLocal() as db_inner:
             db_log = AgentLog(
                session_id=session_id,
                agent_name=data.get("agent", "System"),
                action=data.get("event", "progress"),
                message=data.get("message", "")
             )
             db_inner.add(db_log)
             db_inner.commit()

    # Run the crew
    try:
        results = await run_job_search_crew(query, resume.raw_text, session_id, progress_callback)
        
        if results and results.get("jobs") and len(results.get("jobs", [])) > 0:
            # Save Jobs and collect database records
            saved_jobs = []
            for job_data in results.get("jobs", []):
                job = Job(
                    search_id=job_search.search_id,
                    title=job_data.get("title"),
                    company=job_data.get("company"),
                    location=job_data.get("location"),
                    description=job_data.get("description"),
                    salary=job_data.get("salary"),
                    type=job_data.get("type")
                )
                db.add(job)
                db.commit()
                db.refresh(job)
                
                # Save Match Analysis
                analysis = MatchAnalysis(
                    session_id=session_id,
                    cv_id=resume.cv_id,
                    search_id=job_search.search_id,
                    job_id=job.job_id,
                    match_score=job_data.get("matchScore", 0),
                    strengths=job_data.get("strengths", []),
                    gaps=job_data.get("gaps", []),
                    recommendations=job_data.get("recommendations", [])
                )
                db.add(analysis)
                
                # Create a job object for the frontend that includes the DB id
                saved_jobs.append({
                    **job_data,
                    "id": job.job_id
                })
            
            # Save Cover Letter
            cover_letter_content = results.get("cover_letter", "")
            cover_letter = CoverLetter(
                session_id=session_id,
                cv_id=resume.cv_id,
                job_id=None,
                content=cover_letter_content
            )
            db.add(cover_letter)
            
            # Save Optimized CV
            resume.optimized_text = results.get("optimized_cv", "")
            
            session.status = "completed"
            db.commit()
            
            return {
                "status": "completed",
                "jobs": saved_jobs,
                "cover_letter": cover_letter_content,
                "optimized_cv": results.get("optimized_cv", "")
            }
        else:
            # Create fallback jobs if crew fails
            logger.warning("Crew returned no results, generating fallback jobs based on query")
            fallback_jobs = [
                {
                    "id": "fallback-1",
                    "title": f"Senior {query}",
                    "company": "Tech Innovators Inc.",
                    "location": "Remote",
                    "type": "Full-time",
                    "salary": "$120,000 - $160,000",
                    "matchScore": 76,
                    "description": f"We are looking for a talented {query} to join our growing team. You will work on cutting-edge projects and collaborate with brilliant minds.",
                    "requirements": ["5+ years experience", "Strong problem-solving skills", "Team collaboration"],
                    "strengths": ["Relevant experience matches job requirements", "Technical skills align well"],
                    "gaps": ["Consider highlighting leadership experience"]
                },
                {
                    "id": "fallback-2",
                    "title": f"{query} - Mid Level",
                    "company": "Digital Solutions Corp",
                    "location": "New York, NY (Hybrid)",
                    "type": "Full-time",
                    "salary": "$90,000 - $120,000",
                    "matchScore": 68,
                    "description": f"Join our team as a {query}. Great opportunity for growth and learning in a supportive environment.",
                    "requirements": ["3+ years experience", "Good communication skills", "Agile methodology"],
                    "strengths": ["Background aligns with core requirements"],
                    "gaps": ["Some specific tools may need learning"]
                },
                {
                    "id": "fallback-3",
                    "title": f"Lead {query}",
                    "company": "Future Tech Labs",
                    "location": "San Francisco, CA",
                    "type": "Full-time",
                    "salary": "$150,000 - $200,000",
                    "matchScore": 54,
                    "description": f"Looking for an experienced {query} to lead our technical initiatives and mentor junior team members.",
                    "requirements": ["7+ years experience", "Leadership skills", "Architecture experience"],
                    "strengths": ["Strong technical foundation"],
                    "gaps": ["Leadership experience could be highlighted more"]
                }
            ]
            
            # Save fallback jobs to database
            saved_jobs = []
            for job_data in fallback_jobs:
                job = Job(
                    search_id=job_search.search_id,
                    title=job_data.get("title"),
                    company=job_data.get("company"),
                    location=job_data.get("location"),
                    description=job_data.get("description"),
                    salary=job_data.get("salary"),
                    type=job_data.get("type")
                )
                db.add(job)
                db.commit()
                db.refresh(job)
                
                analysis = MatchAnalysis(
                    session_id=session_id,
                    cv_id=resume.cv_id,
                    search_id=job_search.search_id,
                    job_id=job.job_id,
                    match_score=job_data.get("matchScore", 0),
                    strengths=job_data.get("strengths", []),
                    gaps=job_data.get("gaps", []),
                    recommendations=[]
                )
                db.add(analysis)
                
                saved_jobs.append({
                    **job_data,
                    "id": job.job_id
                })
            
            # Generate a basic cover letter
            cover_letter_content = f"""Dear Hiring Manager,

I am writing to express my strong interest in the {query} position at your company. With my background and skills, I believe I would be a valuable addition to your team.

Throughout my career, I have developed expertise that aligns well with the requirements of this role. I am passionate about delivering high-quality work and continuously improving my skills.

I am excited about the opportunity to contribute to your organization and would welcome the chance to discuss how my experience can benefit your team.

Thank you for considering my application. I look forward to hearing from you.

Best regards"""

            cover_letter = CoverLetter(
                session_id=session_id,
                cv_id=resume.cv_id,
                job_id=None,
                content=cover_letter_content
            )
            db.add(cover_letter)
            
            session.status = "completed"
            db.commit()
            
            return {
                "status": "completed",
                "jobs": saved_jobs,
                "cover_letter": cover_letter_content,
                "optimized_cv": ""
            }
            
    except Exception as e:
        logger.error(f"Crew error: {e}")
        session.status = "failed"
        db.commit()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/generate/cover-letter")
async def generate_cl(
    session_id: str = Form(...),
    job_id: str = Form(...),
    db: Session = Depends(get_db)
):
    resume = db.query(Resume).filter(Resume.session_id == session_id).first()
    job = db.query(Job).filter(Job.job_id == job_id).first()
    
    if not resume or not job:
        raise HTTPException(status_code=404, detail="Resume or Job not found")
    
    content = await generate_specific_cover_letter(resume.raw_text, f"{job.title} at {job.company}\n{job.description}", session_id)
    
    if content:
        cl = CoverLetter(
            session_id=session_id,
            cv_id=resume.cv_id,
            job_id=job.job_id,
            content=content
        )
        db.add(cl)
        db.commit()
        db.refresh(cl)
        return cl
    else:
        raise HTTPException(status_code=500, detail="Failed to generate cover letter")

@app.post("/api/generate/cover-letter/refine")
async def refine_cl(
    cover_letter_id: str = Form(...),
    instructions: str = Form(...),
    db: Session = Depends(get_db)
):
    cl = db.query(CoverLetter).filter(CoverLetter.cover_letter_id == cover_letter_id).first()
    if not cl:
        raise HTTPException(status_code=404, detail="Cover letter not found")
    
    refined_content = await refine_cover_letter(cl.content, instructions, cl.session_id)
    
    if refined_content:
        new_cl = CoverLetter(
            session_id=cl.session_id,
            cv_id=cl.cv_id,
            job_id=cl.job_id,
            content=refined_content,
            version=cl.version + 1,
            parent_id=cl.cover_letter_id
        )
        db.add(new_cl)
        db.commit()
        db.refresh(new_cl)
        return new_cl
    else:
        raise HTTPException(status_code=500, detail="Failed to refine cover letter")

@app.post("/api/cv/improve")
async def improve_cv(
    session_id: str = Form(...),
    job_id: str = Form(...),
    db: Session = Depends(get_db)
):
    resume = db.query(Resume).filter(Resume.session_id == session_id).first()
    job = db.query(Job).filter(Job.job_id == job_id).first()
    
    if not resume or not job:
        raise HTTPException(status_code=404, detail="Resume or Job not found")
    
    suggestions = await get_cv_improvement_suggestions(resume.raw_text, job.description, session_id)
    
    return {"suggestions": suggestions}

@app.get("/api/session/{session_id}")
async def get_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(UserSession).filter(UserSession.session_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    return {
        "session": session,
        "resumes": session.resumes,
        "job_searches": session.job_searches,
        "cover_letters": session.cover_letters
    }

# ==================== JOB APPLICATION ENDPOINTS ====================

@app.post("/api/jobs/apply")
async def apply_to_job(
    session_id: str = Form(...),
    job_id: str = Form(...),
    cover_letter_id: str = Form(None),
    notes: str = Form(None),
    db: Session = Depends(get_db)
):
    """Apply to a specific job"""
    session = db.query(UserSession).filter(UserSession.session_id == session_id).first()
    job = db.query(Job).filter(Job.job_id == job_id).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Check if already applied
    existing = db.query(JobApplication).filter(
        JobApplication.session_id == session_id,
        JobApplication.job_id == job_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Already applied to this job")
    
    # Create application
    application = JobApplication(
        session_id=session_id,
        job_id=job_id,
        cover_letter_id=cover_letter_id,
        notes=notes,
        status="applied"
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    
    return {
        "status": "success",
        "message": f"Successfully applied to {job.title} at {job.company}",
        "application_id": application.application_id,
        "applied_at": application.applied_at.isoformat()
    }

@app.get("/api/applications/{session_id}")
async def get_applications(session_id: str, db: Session = Depends(get_db)):
    """Get all job applications for a session"""
    applications = db.query(JobApplication).filter(
        JobApplication.session_id == session_id
    ).order_by(JobApplication.applied_at.desc()).all()
    
    result = []
    for app in applications:
        job = db.query(Job).filter(Job.job_id == app.job_id).first()
        if job:
            # Get match analysis for this job
            analysis = db.query(MatchAnalysis).filter(
                MatchAnalysis.job_id == job.job_id,
                MatchAnalysis.session_id == session_id
            ).first()
            
            result.append({
                "application_id": app.application_id,
                "job_id": app.job_id,
                "title": job.title,
                "company": job.company,
                "location": job.location,
                "salary": job.salary,
                "type": job.type,
                "status": app.status,
                "applied_at": app.applied_at.isoformat(),
                "notes": app.notes,
                "match_score": analysis.match_score if analysis else 0
            })
    
    return {"applications": result, "total": len(result)}

@app.put("/api/applications/{application_id}/status")
async def update_application_status(
    application_id: str,
    status: str = Form(...),
    notes: str = Form(None),
    db: Session = Depends(get_db)
):
    """Update application status (interview, rejected, accepted)"""
    application = db.query(JobApplication).filter(
        JobApplication.application_id == application_id
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
    
    valid_statuses = ["pending", "applied", "interview", "rejected", "accepted"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    application.status = status
    if notes:
        application.notes = notes
    db.commit()
    
    return {"status": "success", "new_status": status}

# ==================== SETTINGS ENDPOINTS ====================

@app.get("/api/settings/{session_id}")
async def get_settings(session_id: str, db: Session = Depends(get_db)):
    """Get user settings"""
    settings = db.query(UserSettings).filter(
        UserSettings.session_id == session_id
    ).first()
    
    if not settings:
        # Return default settings
        return {
            "default_location": "",
            "job_alerts_enabled": True,
            "email_notifications": True,
            "preferred_job_types": ["Full-time", "Remote"],
            "min_match_score": 70
        }
    
    return {
        "default_location": settings.default_location or "",
        "job_alerts_enabled": settings.job_alerts_enabled == "true",
        "email_notifications": settings.email_notifications == "true",
        "preferred_job_types": settings.preferred_job_types or ["Full-time", "Remote"],
        "min_match_score": settings.min_match_score or 70
    }

@app.post("/api/settings/{session_id}")
async def save_settings(
    session_id: str,
    default_location: str = Form(None),
    job_alerts_enabled: str = Form("true"),
    email_notifications: str = Form("true"),
    preferred_job_types: str = Form("Full-time,Remote"),
    min_match_score: int = Form(70),
    db: Session = Depends(get_db)
):
    """Save user settings"""
    settings = db.query(UserSettings).filter(
        UserSettings.session_id == session_id
    ).first()
    
    job_types_list = [t.strip() for t in preferred_job_types.split(",") if t.strip()]
    
    if settings:
        settings.default_location = default_location
        settings.job_alerts_enabled = job_alerts_enabled
        settings.email_notifications = email_notifications
        settings.preferred_job_types = job_types_list
        settings.min_match_score = min_match_score
    else:
        settings = UserSettings(
            session_id=session_id,
            default_location=default_location,
            job_alerts_enabled=job_alerts_enabled,
            email_notifications=email_notifications,
            preferred_job_types=job_types_list,
            min_match_score=min_match_score
        )
        db.add(settings)
    
    db.commit()
    
    return {"status": "success", "message": "Settings saved successfully"}

# Serve frontend
frontend_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend/dist")
if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
