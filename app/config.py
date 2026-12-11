"""Application settings, loaded from environment variables / .env."""
from functools import lru_cache
from typing import List, Optional

from pydantic import AliasChoices, Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "JobMatch AI"
    environment: str = "development"  # development | production | test

    # Database: SQLite for local dev, Postgres (e.g. Neon) in production.
    database_url: str = "sqlite:///./jobmatch.db"

    # Comma-separated list of allowed frontend origins.
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Auth. SECRET_KEY must be a long random string in production.
    secret_key: str = "dev-insecure-change-me"
    access_token_days: int = 7

    # Uploads
    max_upload_mb: int = 5

    # LLM: any OpenAI-compatible API. Defaults to Groq.
    llm_api_key: Optional[str] = Field(None, validation_alias=AliasChoices("LLM_API_KEY", "GROQ_API_KEY"))
    llm_base_url: str = "https://api.groq.com/openai/v1"
    llm_model: str = Field(
        "llama-3.3-70b-versatile", validation_alias=AliasChoices("LLM_MODEL", "GROQ_MODEL_NAME")
    )

    # Job sources. Remotive and Arbeitnow need no key and are always on.
    adzuna_app_id: Optional[str] = None
    adzuna_app_key: Optional[str] = None
    adzuna_country: str = "us"  # us, gb, in, ca, au, de, ...
    jsearch_api_key: Optional[str] = None  # RapidAPI key for JSearch

    @field_validator("database_url")
    @classmethod
    def _normalize_db_url(cls, v: str) -> str:
        # Heroku/Render style URLs use the legacy "postgres://" scheme.
        if v.startswith("postgres://"):
            v = "postgresql://" + v[len("postgres://"):]
        return v

    @model_validator(mode="after")
    def _require_secret_in_prod(self):
        if self.environment == "production" and self.secret_key == "dev-insecure-change-me":
            raise ValueError("SECRET_KEY must be set in production")
        return self

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    return Settings()
