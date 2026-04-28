from __future__ import annotations

import logging
import re

import requests

from src.config import load_notification_config
from src.models import CategorySummary, ScrapeReport

logger = logging.getLogger(__name__)

TELEGRAM_API = "https://api.telegram.org"
MAX_MESSAGE_LENGTH = 4096


def send_message(text: str) -> bool:
    config = load_notification_config()
    if not config.telegram_configured:
        logger.info("Telegram not configured, skipping message")
        return False

    chunks = _split_message(text)
    success = True
    for chunk in chunks:
        ok = _post_message(config.telegram_bot_token, config.telegram_chat_id, chunk)
        if not ok:
            success = False
    return success


def send_scrape_summary(
    report: ScrapeReport,
    summaries: dict[str, CategorySummary],
) -> bool:
    config = load_notification_config()
    if not config.telegram_configured:
        logger.info("Telegram not configured, skipping scrape summary")
        return False

    status_emoji = "OK" if report.status == "completed" else "FAILED"
    lines = [
        f"*Scrape Report \\- {_escape_md(report.platform.value)}*",
        f"Status: {status_emoji} {_escape_md(report.status)}",
        f"Duration: {report.duration_seconds:.1f}s",
        f"Categories: {report.categories_scraped}",
        f"Products: {report.products_found}",
        "",
    ]

    for category, summary in summaries.items():
        lines.append(f"*{_escape_md(category)}*")
        lines.append(
            f"  Products: {summary.total_products} \\| "
            f"Avg: £{summary.avg_price:.0f} \\| "
            f"Rating: {summary.avg_rating:.1f}"
        )

        for i, snap in enumerate(summary.top_5_by_reviews[:5], 1):
            lines.append(
                f"  {i}\\. {_escape_md(snap.product_id)} "
                f"£{snap.price_current:.0f} "
                f"\\({snap.review_count} reviews\\)"
            )
        lines.append("")

    text = "\n".join(lines)
    return send_message(text)


def send_alert(message: str) -> bool:
    config = load_notification_config()
    if not config.telegram_configured:
        logger.info("Telegram not configured, skipping alert")
        return False

    text = f"*ALERT*\n\n{_escape_md(message)}"
    return _post_message(
        config.telegram_bot_token,
        config.telegram_chat_id,
        text,
    )


def _post_message(token: str, chat_id: str, text: str) -> bool:
    url = f"{TELEGRAM_API}/bot{token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "MarkdownV2",
        "disable_web_page_preview": True,
    }

    try:
        resp = requests.post(url, json=payload, timeout=15)
        if resp.status_code != 200:
            logger.error(
                "Telegram API error %d: %s", resp.status_code, resp.text
            )
            return False
        return True
    except Exception:
        logger.error("Failed to send Telegram message", exc_info=True)
        return False


def _escape_md(text: str) -> str:
    special_chars = r"_*[]()~`>#+-=|{}.!"
    return re.sub(f"([{re.escape(special_chars)}])", r"\\\1", text)


def _split_message(text: str) -> list[str]:
    if len(text) <= MAX_MESSAGE_LENGTH:
        return [text]

    chunks: list[str] = []
    while text:
        if len(text) <= MAX_MESSAGE_LENGTH:
            chunks.append(text)
            break
        split_at = text.rfind("\n", 0, MAX_MESSAGE_LENGTH)
        if split_at == -1:
            split_at = MAX_MESSAGE_LENGTH
        chunks.append(text[:split_at])
        text = text[split_at:].lstrip("\n")

    return chunks
