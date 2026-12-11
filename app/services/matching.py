"""Deterministic, explainable CV <-> job match scoring.

The score is reproducible (same inputs -> same score) and every point of it can
be explained to the user. An LLM is only used elsewhere to write narrative text
on top of these results; it never decides the score.

Score components (weights sum to 1.0):
- skills       0.50  share of the job's skills that appear in the CV
- similarity   0.25  TF-IDF cosine similarity of CV and job text (rescaled)
- title        0.15  how well the job title matches the CV and the searched role
- experience   0.10  CV years of experience vs. years the job asks for
If a job lists no recognizable skills, the skills weight is spread over the rest.
"""
from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass, field
from datetime import date
from typing import Dict, Iterable, List, Optional

from app.services.skills import extract_skills, find_skill_evidence

WEIGHTS = {"skills": 0.50, "similarity": 0.25, "title": 0.15, "experience": 0.10}

_STOPWORDS = set(
    """a an and are as at be by for from has have in is it its of on or our that the
    their this to was were will with you your we they he she i me my us them job role
    work working team teams company experience years year strong ability skills skill
    including etc using use within across new about who what which when where how
    looking join help make well good great more most other such than then into also
    must should can may plus preferred required requirements responsibilities""".split()
)
_WORD_RE = re.compile(r"[a-z][a-z0-9+#.]*[a-z0-9+#]|[a-z]")
_SENIORITY = {"senior", "sr", "junior", "jr", "lead", "principal", "staff", "head", "mid", "level", "i", "ii", "iii"}


def tokenize(text: str) -> List[str]:
    return [t for t in _WORD_RE.findall((text or "").lower()) if t not in _STOPWORDS and len(t) > 1]


def tfidf_cosine(doc_a: str, doc_b: str, corpus: Optional[Iterable[str]] = None) -> float:
    """Cosine similarity of two documents with IDF computed over ``corpus``."""
    ta, tb = Counter(tokenize(doc_a)), Counter(tokenize(doc_b))
    if not ta or not tb:
        return 0.0
    docs = [set(ta), set(tb)] + [set(tokenize(d)) for d in (corpus or [])]
    n = len(docs)
    df = Counter(term for d in docs for term in d)
    idf = {t: math.log((1 + n) / (1 + c)) + 1 for t, c in df.items()}

    def vec(tf: Counter) -> Dict[str, float]:
        return {t: (1 + math.log(c)) * idf[t] for t, c in tf.items()}

    va, vb = vec(ta), vec(tb)
    dot = sum(v * vb.get(t, 0.0) for t, v in va.items())
    na = math.sqrt(sum(v * v for v in va.values()))
    nb = math.sqrt(sum(v * v for v in vb.values()))
    return dot / (na * nb) if na and nb else 0.0


_YEARS_REQ_RE = re.compile(r"(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?(?:years?|yrs?)", re.I)
_RANGE_RE = re.compile(
    r"((?:19|20)\d{2})\s*(?:-|–|—|to)\s*((?:19|20)\d{2}|present|current|now|today)", re.I
)


def required_years(job_text: str) -> Optional[int]:
    """Smallest 'N+ years' requirement mentioned in the job text (ignores absurd values)."""
    values = [int(m.group(1)) for m in _YEARS_REQ_RE.finditer(job_text or "")]
    values = [v for v in values if 0 < v <= 20]
    return min(values) if values else None


def cv_years(cv_text: str, today: Optional[date] = None) -> Optional[float]:
    """Estimate total years of experience from date ranges like '2019 - Present'."""
    this_year = (today or date.today()).year
    spans = []
    for m in _RANGE_RE.finditer(cv_text or ""):
        start = int(m.group(1))
        end_raw = m.group(2).lower()
        end = this_year if not end_raw.isdigit() else int(end_raw)
        if start <= end <= this_year:
            spans.append((start, end))
    if not spans:
        explicit = [int(m.group(1)) for m in _YEARS_REQ_RE.finditer(cv_text or "")]
        explicit = [v for v in explicit if 0 < v <= 45]
        return float(max(explicit)) if explicit else None
    # Merge overlapping ranges so parallel roles/education aren't double counted.
    spans.sort()
    total, cur_s, cur_e = 0, *spans[0]
    for s, e in spans[1:]:
        if s <= cur_e:
            cur_e = max(cur_e, e)
        else:
            total += cur_e - cur_s
            cur_s, cur_e = s, e
    total += cur_e - cur_s
    return float(total)


def _title_score(job_title: str, cv_text: str, query: str) -> float:
    words = {w for w in tokenize(job_title) if w not in _SENIORITY}
    if not words:
        return 0.5
    cv_tokens, q_tokens = set(tokenize(cv_text)), set(tokenize(query))
    in_cv = len(words & cv_tokens) / len(words)
    in_query = len(words & q_tokens) / len(words)
    return max(in_cv, in_query * 0.9)


def _experience_score(job_text: str, cv_text: str) -> float:
    need = required_years(job_text)
    if need is None:
        return 1.0
    have = cv_years(cv_text)
    if have is None:
        return 0.5  # unknown: neutral
    return min(1.0, have / need)


@dataclass
class MatchResult:
    score: int
    breakdown: Dict[str, int]
    matched_skills: List[str] = field(default_factory=list)
    missing_skills: List[str] = field(default_factory=list)
    evidence: Dict[str, str] = field(default_factory=dict)
    required_years: Optional[int] = None
    cv_years: Optional[float] = None

    def to_dict(self) -> dict:
        return {
            "score": self.score,
            "breakdown": self.breakdown,
            "matched_skills": self.matched_skills,
            "missing_skills": self.missing_skills,
            "evidence": self.evidence,
            "required_years": self.required_years,
            "cv_years": self.cv_years,
        }


def match(
    cv_text: str,
    job_title: str,
    job_description: str,
    query: str = "",
    corpus: Optional[Iterable[str]] = None,
    cv_skills: Optional[set] = None,
) -> MatchResult:
    job_text = f"{job_title}\n{job_description}"
    cv_skills = cv_skills if cv_skills is not None else extract_skills(cv_text)
    job_skills = extract_skills(job_text)

    matched = sorted(job_skills & cv_skills)
    missing = sorted(job_skills - cv_skills)

    # TF-IDF cosine of real CV/JD pairs rarely exceeds ~0.5, so rescale to 0..1.
    sim_raw = tfidf_cosine(cv_text, job_text, corpus)
    parts = {
        "skills": (len(matched) / len(job_skills)) if job_skills else None,
        "similarity": min(1.0, sim_raw / 0.4),
        "title": _title_score(job_title, cv_text, query),
        "experience": _experience_score(job_text, cv_text),
    }

    active = {k: w for k, w in WEIGHTS.items() if parts[k] is not None}
    total_w = sum(active.values())
    score = sum(parts[k] * w for k, w in active.items()) / total_w

    return MatchResult(
        score=round(score * 100),
        breakdown={k: (round(v * 100) if v is not None else None) for k, v in parts.items()},
        matched_skills=matched,
        missing_skills=missing,
        evidence={s: find_skill_evidence(cv_text, s) for s in matched},
        required_years=required_years(job_text),
        cv_years=cv_years(cv_text),
    )
