"""Apply database migrations (alembic upgrade head). Run: python -m app.migrate"""
import os

from alembic import command
from alembic.config import Config

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def upgrade_to_head() -> None:
    cfg = Config(os.path.join(ROOT, "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(ROOT, "migrations"))
    command.upgrade(cfg, "head")


if __name__ == "__main__":
    upgrade_to_head()
