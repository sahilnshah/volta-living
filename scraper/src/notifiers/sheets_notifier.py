from __future__ import annotations

import logging
from datetime import datetime, timezone

import gspread
from google.oauth2.service_account import Credentials

from src.config import load_notification_config
from src.models import CategorySummary, ProductSnapshot

logger = logging.getLogger(__name__)

SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive",
]

HEADER_ROW = [
    "Rank",
    "Delta",
    "Product",
    "Brand",
    "Price",
    "Tier",
    "Rating",
    "Reviews",
    "Images",
    "Delivery",
    "Sponsored",
    "URL",
    "Date",
]


def update_spreadsheet(
    snapshots: dict[str, list[ProductSnapshot]],
    summaries: dict[str, CategorySummary] | None = None,
) -> bool:
    config = load_notification_config()
    if not config.sheets_configured:
        logger.info("Google Sheets not configured, skipping update")
        return False

    try:
        client = _get_client(config.google_service_account_path)
        spreadsheet = client.open_by_key(config.google_sheets_id)
    except Exception:
        logger.error("Failed to connect to Google Sheets", exc_info=True)
        return False

    success = True

    for category_l2, category_snapshots in snapshots.items():
        try:
            _update_category_tab(spreadsheet, category_l2, category_snapshots)
        except Exception:
            logger.error(
                "Failed to update sheet tab for %s", category_l2, exc_info=True
            )
            success = False

    if summaries:
        try:
            _update_summary_tab(spreadsheet, summaries)
        except Exception:
            logger.error("Failed to update Summary tab", exc_info=True)
            success = False

    return success


def _get_client(service_account_path: str) -> gspread.Client:
    credentials = Credentials.from_service_account_file(
        service_account_path, scopes=SCOPES
    )
    return gspread.authorize(credentials)


def _get_or_create_worksheet(
    spreadsheet: gspread.Spreadsheet,
    title: str,
    rows: int = 100,
    cols: int = 15,
) -> gspread.Worksheet:
    try:
        return spreadsheet.worksheet(title)
    except gspread.WorksheetNotFound:
        return spreadsheet.add_worksheet(title=title, rows=rows, cols=cols)


def _update_category_tab(
    spreadsheet: gspread.Spreadsheet,
    category_l2: str,
    snapshots: list[ProductSnapshot],
) -> None:
    ws = _get_or_create_worksheet(spreadsheet, category_l2)
    ws.clear()

    rows: list[list[str | int | float]] = [HEADER_ROW]

    for snap in sorted(snapshots, key=lambda s: s.rank_current):
        delivery = ""
        if snap.delivery_days_min is not None:
            delivery = f"{snap.delivery_days_min}"
            if snap.delivery_days_max and snap.delivery_days_max != snap.delivery_days_min:
                delivery = f"{snap.delivery_days_min}-{snap.delivery_days_max}"
        if snap.delivery_badge:
            delivery = f"{delivery} ({snap.delivery_badge})" if delivery else snap.delivery_badge

        rows.append([
            snap.rank_current,
            "",
            snap.product_id,
            "",
            f"£{snap.price_current:.2f}",
            snap.price_tier.value,
            f"{snap.review_rating:.1f}",
            snap.review_count,
            snap.image_count,
            delivery,
            "Yes" if snap.sponsored_flag else "No",
            f"https://www.example.com/{snap.product_id}",
            snap.scrape_timestamp.strftime("%Y-%m-%d %H:%M"),
        ])

    ws.update(range_name="A1", values=rows)
    logger.info("Updated sheet tab '%s' with %d rows", category_l2, len(rows) - 1)


def _update_summary_tab(
    spreadsheet: gspread.Spreadsheet,
    summaries: dict[str, CategorySummary],
) -> None:
    ws = _get_or_create_worksheet(spreadsheet, "Summary")
    ws.clear()

    header = [
        "Category",
        "Total Products",
        "Avg Price",
        "Min Price",
        "Max Price",
        "Avg Rating",
        "Avg Reviews",
        "Avg Images",
        "Sponsored",
        "Organic",
        "Updated",
    ]
    rows: list[list[str | int | float]] = [header]

    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")

    for category, summary in summaries.items():
        rows.append([
            category,
            summary.total_products,
            f"£{summary.avg_price:.2f}",
            f"£{summary.min_price:.2f}",
            f"£{summary.max_price:.2f}",
            f"{summary.avg_rating:.2f}",
            f"{summary.avg_review_count:.0f}",
            f"{summary.avg_image_count:.1f}",
            summary.sponsored_count,
            summary.organic_count,
            now_str,
        ])

    ws.update(range_name="A1", values=rows)
    logger.info("Updated Summary tab with %d categories", len(summaries))
