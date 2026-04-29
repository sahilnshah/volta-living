from __future__ import annotations

import os
import sys
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

CATEGORIES: tuple[dict[str, str], ...] = (
    {"l1": "Living Room", "l2": "Coffee Tables"},
    {"l1": "Dining Room", "l2": "Dining Chairs"},
    {"l1": "Home Decor", "l2": "Rugs"},
    {"l1": "Office", "l2": "Home Office"},
    {"l1": "Living Room", "l2": "Side Tables"},
    {"l1": "Bedroom", "l2": "Bedsheets & Linens"},
)

WAYFAIR_BASE_URL = "https://www.wayfair.co.uk"
AMAZON_BASE_URL = "https://www.amazon.co.uk"
DUNELM_BASE_URL = "https://www.dunelm.com"
ARGOS_BASE_URL = "https://www.argos.co.uk"

WAYFAIR_CATEGORY_URLS: dict[str, str] = {
    "Coffee Tables": "/keyword.php?keyword=coffee+tables&sortby=bestselling",
    "Dining Chairs": "/keyword.php?keyword=dining+chairs&sortby=bestselling",
    "Rugs": "/keyword.php?keyword=rugs&sortby=bestselling",
    "Home Office": "/keyword.php?keyword=home+office+desk&sortby=bestselling",
    "Side Tables": "/keyword.php?keyword=side+tables&sortby=bestselling",
    "Bedsheets & Linens": "/keyword.php?keyword=bed+sheets+linen&sortby=bestselling",
}

AMAZON_CATEGORY_URLS: dict[str, str] = {
    "Coffee Tables": "/s?k=coffee+tables&s=review-rank",
    "Dining Chairs": "/s?k=dining+chairs&s=review-rank",
    "Rugs": "/s?k=rugs&s=review-rank",
    "Home Office": "/s?k=home+office+desk&s=review-rank",
    "Side Tables": "/s?k=side+tables&s=review-rank",
    "Bedsheets & Linens": "/s?k=bedsheets+linens&s=review-rank",
}


def _require_env(key: str) -> str:
    value = os.getenv(key)
    if not value:
        print(f"FATAL: Required environment variable '{key}' is not set.", file=sys.stderr)
        sys.exit(1)
    return value


@dataclass(frozen=True)
class DbConfig:
    host: str
    port: int
    database: str
    user: str
    password: str

    @property
    def dsn(self) -> str:
        return (
            f"host={self.host} port={self.port} "
            f"dbname={self.database} user={self.user} password={self.password}"
        )


@dataclass(frozen=True)
class NotificationConfig:
    email_sender: str
    email_password: str
    email_recipients: tuple[str, ...]
    telegram_bot_token: str
    telegram_chat_id: str
    google_sheets_id: str
    google_service_account_path: str

    @property
    def email_configured(self) -> bool:
        return bool(self.email_sender and self.email_password)

    @property
    def telegram_configured(self) -> bool:
        return bool(self.telegram_bot_token and self.telegram_chat_id)

    @property
    def sheets_configured(self) -> bool:
        return bool(self.google_sheets_id and self.google_service_account_path)


@dataclass(frozen=True)
class ScrapeConfig:
    top_n_products: int
    request_timeout_seconds: int
    min_delay_seconds: float
    max_delay_seconds: float
    max_retries: int
    headless: bool
    health_port: int


def load_db_config() -> DbConfig:
    return DbConfig(
        host=_require_env("DB_HOST"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=_require_env("DB_NAME"),
        user=_require_env("DB_USER"),
        password=_require_env("DB_PASSWORD"),
    )


def load_notification_config() -> NotificationConfig:
    recipient = os.getenv("GMAIL_RECIPIENT", "")
    recipients = tuple(r.strip() for r in recipient.split(",") if r.strip())
    return NotificationConfig(
        email_sender=os.getenv("GMAIL_USER", ""),
        email_password=os.getenv("GMAIL_APP_PASSWORD", ""),
        email_recipients=recipients,
        telegram_bot_token=os.getenv("TELEGRAM_BOT_TOKEN", ""),
        telegram_chat_id=os.getenv("TELEGRAM_CHAT_ID", ""),
        google_sheets_id=os.getenv("GOOGLE_SHEETS_SPREADSHEET_ID", ""),
        google_service_account_path=os.getenv("GOOGLE_SHEETS_CREDS_FILE", ""),
    )


def load_scrape_config() -> ScrapeConfig:
    return ScrapeConfig(
        top_n_products=int(os.getenv("SCRAPE_TOP_N", "20")),
        request_timeout_seconds=int(os.getenv("REQUEST_TIMEOUT", "30")),
        min_delay_seconds=float(os.getenv("REQUEST_DELAY_MIN", "1.5")),
        max_delay_seconds=float(os.getenv("REQUEST_DELAY_MAX", "3.5")),
        max_retries=int(os.getenv("MAX_RETRIES", "3")),
        headless=os.getenv("HEADLESS", "true").lower() == "true",
        health_port=int(os.getenv("HEALTH_PORT", "8080")),
    )


INIT_SQL_PATH = Path(__file__).parent / "init.sql"
