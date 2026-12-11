"""Request/response schemas."""
from datetime import datetime
from typing import List, Optional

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
