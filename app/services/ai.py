"""AI-written content built on top of deterministic match results.

The LLM never changes match scores; it explains them and writes text.
"""
from __future__ import annotations

from typing import List, Literal

from pydantic import BaseModel, Field

from app.services.llm import complete_json, complete_text, wrap


class JobInsights(BaseModel):
    summary: str = Field(description="One or two sentences on overall fit")
    strengths: List[str] = Field(default_factory=list, max_length=5)
    gaps: List[str] = Field(default_factory=list, max_length=5)
    tips: List[str] = Field(default_factory=list, max_length=5)


class CvSuggestions(BaseModel):
    suggestions: List[str] = Field(default_factory=list, max_length=8)
    keywords_to_add: List[str] = Field(default_factory=list, max_length=12)


class InterviewQuestion(BaseModel):
    question: str
    why_asked: str
    answer_tips: str


class InterviewPrep(BaseModel):
    questions: List[InterviewQuestion] = Field(default_factory=list, max_length=10)


class RoleSuggestions(BaseModel):
    roles: List[str] = Field(default_factory=list, max_length=6)


def _job_block(title: str, company: str, description: str) -> str:
    return wrap("job", f"{title} at {company}\n\n{description}", limit=6000)


async def job_insights(cv: str, title: str, company: str, description: str, match: dict) -> JobInsights:
    facts = (
        f"Computed match score: {match.get('score')}%.\n"
        f"Matched skills: {', '.join(match.get('matched_skills', [])) or 'none'}.\n"
        f"Missing skills: {', '.join(match.get('missing_skills', [])) or 'none'}."
    )
    return await complete_json(
        "You are a concise, honest career coach. Explain the fit between the CV and the job. "
        "Use the computed facts; do not contradict or restate the score differently.",
        f"{wrap('cv', cv)}\n{_job_block(title, company, description)}\n{facts}\n"
        "Give 2-4 specific strengths, 1-4 gaps and 2-4 practical tips.",
        JobInsights,
    )


Tone = Literal["professional", "enthusiastic", "concise", "friendly"]


async def cover_letter(cv: str, title: str, company: str, description: str, tone: Tone = "professional",
                       words: int = 300) -> str:
    return await complete_text(
        "You are an expert cover letter writer. Write in first person as the candidate. "
        "Only use achievements present in the CV. Output plain text, no markdown headings, "
        "no placeholders like [Your Name] except for contact details you cannot know.",
        f"{wrap('cv', cv)}\n{_job_block(title, company, description)}\n"
        f"Write a {tone} cover letter of about {words} words tailored to this job.",
        temperature=0.6,
    )


async def refine_cover_letter(letter: str, instructions: str) -> str:
    return await complete_text(
        "You edit cover letters. Apply the user's instructions and return only the full revised letter.",
        f"{wrap('letter', letter)}\n{wrap('instructions', instructions, limit=1000)}",
        temperature=0.5,
    )


async def cv_suggestions(cv: str, title: str, company: str, description: str, missing: List[str]) -> CvSuggestions:
    return await complete_json(
        "You are an ATS and resume expert. Give specific, actionable edits to the CV for this job. "
        "Never suggest claiming skills the candidate does not have; suggest how to surface real ones.",
        f"{wrap('cv', cv)}\n{_job_block(title, company, description)}\n"
        f"Skills in the job but not found in the CV: {', '.join(missing) or 'none'}.",
        CvSuggestions,
    )


async def interview_prep(cv: str, title: str, company: str, description: str) -> InterviewPrep:
    return await complete_json(
        "You are an interview coach. Write likely interview questions for this job, mixing technical "
        "and behavioural ones, tailored to the candidate's CV.",
        f"{wrap('cv', cv)}\n{_job_block(title, company, description)}\nGive 6-8 questions.",
        InterviewPrep,
        temperature=0.4,
    )


async def suggest_roles(cv: str) -> RoleSuggestions:
    return await complete_json(
        "You are a career advisor. Suggest job titles this candidate should search for, "
        "as short search queries (2-4 words each), most suitable first.",
        wrap("cv", cv),
        RoleSuggestions,
    )
