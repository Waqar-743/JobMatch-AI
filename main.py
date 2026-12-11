import os
import logging
from dotenv import load_dotenv
from crewai import Agent, Task, Crew, Process, LLM
from crewai_tools import SerperDevTool
from pydantic import BaseModel, Field
from typing import List, Optional

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class JobOutput(BaseModel):
    id: Optional[str] = None
    title: str
    company: str
    location: Optional[str] = "Remote"
    type: Optional[str] = "Full-time"
    salary: Optional[str] = "Competitive"
    matchScore: int
    description: str
    requirements: List[str] = []
    strengths: List[str] = []
    gaps: List[str] = []
    recommendations: List[str] = []

class JobResults(BaseModel):
    jobs: List[JobOutput]

# Load environment variables from .env file
load_dotenv()

def initialize_llm():
    """
    Initializes the Groq LLM using CrewAI's LLM class.
    """
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY environment variable is required")
        
    model_name = os.getenv("GROQ_MODEL_NAME", "llama-3.3-70b-versatile")
    
    return LLM(
        model=f"groq/{model_name}",
        api_key=api_key,
        temperature=0.7,
        max_tokens=4096,
        timeout=120
    )

import asyncio

async def run_job_search_crew(job_query, resume_text, session_id=None, websocket_callback=None):
    """
    Orchestrates the multi-agent job search workflow with optional progress updates.
    """
    def send_update_sync(message, event="agent_progress", agent=None):
        if websocket_callback:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                asyncio.run_coroutine_threadsafe(
                    websocket_callback({
                        "event": event,
                        "agent": agent,
                        "message": message,
                        "session_id": session_id
                    }),
                    loop
                )

    try:
        llm = initialize_llm()
        
        serper_api_key = os.getenv("SERPER_API_KEY")
        if not serper_api_key:
            raise ValueError("SERPER_API_KEY environment variable is required")
        
        search_tool = SerperDevTool(api_key=serper_api_key)

        logger.info(f"Kicking off search for: {job_query}")
        send_update_sync("Initialising agents...", event="agent_start", agent="Job Researcher")

        # 1. Researcher - Finds real job postings
        researcher = Agent(
            role='Job Search Specialist',
            goal='Find current, real job openings that match the user query using web search.',
            backstory=(
                "You are an expert job search specialist with access to real-time search tools. "
                "You find high-quality job postings from LinkedIn, Indeed, Glassdoor and company career pages."
            ),
            tools=[search_tool],
            llm=llm,
            verbose=True,
            allow_delegation=False,
            max_iter=5,
            max_retry_limit=2
        )

        research_task = Task(
            description=(
                f"Search for '{job_query}' jobs and find real job postings.\n\n"
                "Use SerperDevTool to search for: '{job_query} jobs hiring now'\n"
                "From search results, extract 4-5 actual job postings with:\n"
                "- Job title\n"
                "- Company name\n"
                "- Location\n"
                "- Job description/requirements from snippets\n"
                "- Salary if mentioned\n\n"
                "Focus on extracting information from search result snippets."
            ),
            expected_output="A list of 4-5 job postings with title, company, location, type, salary, and description.",
            agent=researcher
        )

        # 2. Strategist - Matches candidate to jobs
        strategist = Agent(
            role='Career Match Analyst',
            goal='Analyze candidate skills against job requirements with realistic scoring.',
            backstory=(
                "You are an expert at technical vetting. You compare resume skills and experience "
                "to job requirements. You are REALISTIC with scores - max 84%, minimum 35%."
            ),
            llm=llm,
            verbose=True,
            allow_delegation=False,
            max_iter=5
        )

        matching_task = Task(
            description=(
                "Analyze the candidate's resume against the jobs found.\n\n"
                "### CANDIDATE RESUME ###\n"
                f"{resume_text}\n"
                "### END OF RESUME ###\n\n"
                "Instructions:\n"
                "1. Calculate match percentage (35-84%) based on skills, tools, experience.\n"
                "2. Identify 2-3 Strengths (matching skills) and 1-2 Gaps (missing requirements).\n"
                "3. Return top 3 jobs ranked by match score.\n"
                "4. Assign unique ID to each job (job-1, job-2, job-3)."
            ),
            expected_output=(
                "JSON with 'jobs' array. Each job must have: "
                "id, title, company, location, type, salary, matchScore (35-84), "
                "description, requirements[], strengths[], gaps[]."
            ),
            agent=strategist,
            context=[research_task],
            output_json=JobResults
        )

        # 3. Writer - Creates personalized cover letter
        writer = Agent(
            role='Professional Cover Letter Writer',
            goal='Write a compelling, personalized cover letter for the top job match.',
            backstory="You are a career coach who writes persuasive cover letters that highlight candidate strengths.",
            llm=llm,
            verbose=True,
            allow_delegation=False,
            max_iter=3
        )

        writing_task = Task(
            description=(
                "Write a personalized cover letter for the best-matched job.\n"
                "Include: greeting, why you're interested, relevant skills/experience, call to action.\n"
                "Keep it professional and 200-300 words."
            ),
            expected_output="A professional cover letter in proper format.",
            agent=writer,
            context=[matching_task]
        )

        # 4. CV Optimizer - Suggests improvements
        editor = Agent(
            role='Resume Optimization Expert',
            goal='Provide specific suggestions to improve the CV for target jobs.',
            backstory="You specialize in ATS optimization and keyword matching for technical roles.",
            llm=llm,
            verbose=True,
            allow_delegation=False,
            max_iter=3
        )

        editing_task = Task(
            description=(
                "Based on the job matches, suggest CV improvements:\n"
                "1. Keywords to add\n"
                "2. Skills to highlight\n"
                "3. Experience to emphasize\n"
                "Keep suggestions concise and actionable."
            ),
            expected_output="A list of specific CV improvement suggestions.",
            agent=editor,
            context=[matching_task]
        )

        crew = Crew(
            agents=[researcher, strategist, writer, editor],
            tasks=[research_task, matching_task, writing_task, editing_task],
            process=Process.sequential,
            verbose=True,
            cache=False
        )

        logger.info("Starting Agent Swarm execution...")
        
        # Run the crew in a separate thread to not block the event loop
        result = await asyncio.to_thread(crew.kickoff)
        
        # Result logic update for pydantic output
        jobs_dict = matching_task.output.json_dict if matching_task.output else {}
        final_jobs = jobs_dict.get("jobs", []) if isinstance(jobs_dict, dict) else []

        logger.info(f"Agent Swarm completed. Found {len(final_jobs)} jobs.")
        send_update_sync("Workflow Complete!", event="workflow_complete")
        
        return {
            "jobs": final_jobs,
            "cover_letter": str(writing_task.output.raw) if writing_task.output else "",
            "optimized_cv": str(editing_task.output.raw) if editing_task.output else ""
        }

    except Exception as e:
        logger.error(f"An error occurred during crew execution: {e}")
        return None

async def refine_cover_letter(original_letter, adjustment_instructions, session_id=None, websocket_callback=None):
    """
    Refines an existing cover letter based on user instructions.
    """
    def send_update_sync(message, event="agent_progress", agent=None):
        if websocket_callback:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                asyncio.run_coroutine_threadsafe(
                    websocket_callback({
                        "event": event,
                        "agent": agent,
                        "message": message,
                        "session_id": session_id
                    }),
                    loop
                )

    try:
        llm = initialize_llm()
        
        writer = Agent(
            role='Expert Cover Letter Refiner',
            goal='Refine and polish a cover letter based on specific user feedback.',
            backstory="You are a career coach who helps candidates fine-tune their message.",
            llm=llm,
            verbose=True
        )

        refine_task = Task(
            description=(
                "Original Cover Letter:\n"
                f"{original_letter}\n\n"
                "User Adjustment Instructions:\n"
                f"{adjustment_instructions}\n\n"
                "Refine the letter while maintaining professionalism and the target job context."
            ),
            expected_output="A refined version of the cover letter in professional markdown format.",
            agent=writer
        )

        crew = Crew(agents=[writer], tasks=[refine_task], verbose=True)
        await asyncio.to_thread(crew.kickoff)
        
        return str(refine_task.output.raw)
    except Exception as e:
        logger.error(f"Refinement error: {e}")
        return None

async def generate_specific_cover_letter(resume_text, job_details, session_id=None, websocket_callback=None):
    """
    Generates a cover letter for a specific job.
    """
    def send_update_sync(message, event="agent_progress", agent=None):
        if websocket_callback:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                asyncio.run_coroutine_threadsafe(
                    websocket_callback({
                        "event": event,
                        "agent": agent,
                        "message": message,
                        "session_id": session_id
                    }),
                    loop
                )

    try:
        llm = initialize_llm()
        
        writer = Agent(
            role='Expert Cover Letter Writer',
            goal='Create a compelling, personalized cover letter for a specific job description.',
            backstory="You are an expert at highlighting candidate strengths that align perfectly with job requirements.",
            llm=llm,
            verbose=True
        )

        write_task = Task(
            description=(
                "Job Details:\n"
                f"{job_details}\n\n"
                "Candidate Resume:\n"
                f"{resume_text}\n\n"
                "Write a professional, persuasive cover letter that addresses the job requirements directly."
            ),
            expected_output="A high-quality cover letter in markdown format.",
            agent=writer
        )

        crew = Crew(agents=[writer], tasks=[write_task], verbose=True)
        await asyncio.to_thread(crew.kickoff)
        
        return str(write_task.output.raw)
    except Exception as e:
        logger.error(f"Cover letter generation error: {e}")
        return None

async def get_cv_improvement_suggestions(resume_text, job_description, session_id=None, websocket_callback=None):
    """
    Provides suggestions to improve the CV for a specific job.
    """
    try:
        llm = initialize_llm()
        
        strategist = Agent(
            role='Senior CV Optimization Expert',
            goal='Analyze a CV against a job description and provide high-impact improvement suggestions.',
            backstory="You are an expert recruiter who knows exactly what hiring managers are looking for.",
            llm=llm,
            verbose=True
        )

        improve_task = Task(
            description=(
                "Target Job Description:\n"
                f"{job_description}\n\n"
                "Current Resume:\n"
                f"{resume_text}\n\n"
                "Identify missing skills, phrasing improvements, and structural changes to better align the resume with the target job."
            ),
            expected_output="A list of 5-7 actionable, specific suggestions to improve the resume for this job.",
            agent=strategist
        )

        crew = Crew(agents=[strategist], tasks=[improve_task], verbose=True)
        await asyncio.to_thread(crew.kickoff)
        
        return str(improve_task.output.raw)
    except Exception as e:
        logger.error(f"CV improvement error: {e}")
        return None
