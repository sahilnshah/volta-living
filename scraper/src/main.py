from __future__ import annotations

import argparse
import logging
import sys
import time
from datetime import datetime, timezone

from src.analyzer import (
    generate_category_summary,
    generate_full_report,
    generate_html_report,
)
from src.config import CATEGORIES, load_notification_config, load_scrape_config
from src.database import (
    get_connection,
    get_latest_snapshots,
    get_oos_candidates,
    init_schema,
    refresh_materialized_views,
)
from src.models import Platform, ProductSnapshot, PriceTier
from src.notifiers.email_notifier import send_oos_alert, send_scrape_report
from src.notifiers.sheets_notifier import update_spreadsheet
from src.notifiers.telegram_notifier import send_alert, send_scrape_summary
from src.scrapers.manager import ScraperManager
from src.utils.health import start_health_server, update_health

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Product Intelligence Scraper",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--platforms",
        nargs="+",
        choices=[p.value for p in Platform],
        help="Filter by platform (default: all active)",
    )
    parser.add_argument(
        "--categories",
        nargs="+",
        help="Filter by category_l2 name (default: all)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Scrape and save to DB, skip notifications",
    )
    parser.add_argument(
        "--report",
        action="store_true",
        help="Generate report from existing DB data, no scraping",
    )
    parser.add_argument(
        "--oos-check",
        action="store_true",
        help="Run out-of-stock monitoring only",
    )
    parser.add_argument(
        "--refresh-views",
        action="store_true",
        help="Refresh materialized views only",
    )
    return parser.parse_args(argv)


def _resolve_platforms(platform_names: list[str] | None) -> list[Platform]:
    if platform_names:
        return [Platform(name) for name in platform_names]
    return [Platform.WAYFAIR_UK, Platform.AMAZON_UK]


def _build_snapshots_from_db(
    conn: object,
    platforms: list[Platform],
    categories: list[str] | None,
) -> dict[str, list[ProductSnapshot]]:
    result: dict[str, list[ProductSnapshot]] = {}
    category_names = categories or [c["l2"] for c in CATEGORIES]

    for platform in platforms:
        for cat_l2 in category_names:
            rows = get_latest_snapshots(conn, platform.value, cat_l2, limit=30)
            if not rows:
                continue

            key = f"{platform.value}/{cat_l2}"
            snapshots: list[ProductSnapshot] = []
            for row in rows:
                snapshots.append(ProductSnapshot(
                    product_id=row["product_id"],
                    platform=platform,
                    category_l1="",
                    category_l2=cat_l2,
                    rank_current=row["rank_current"],
                    price_current=float(row["price_current"]),
                    price_tier=PriceTier(row["price_tier"]),
                    review_count=row["review_count"],
                    review_rating=float(row["review_rating"]),
                    image_count=row["image_count"],
                    image_urls=tuple(row.get("image_urls") or []),
                    scrape_timestamp=row["scrape_timestamp"],
                    delivery_days_min=row.get("delivery_days_min"),
                    delivery_days_max=row.get("delivery_days_max"),
                    delivery_badge=row.get("delivery_badge"),
                    oos_flag=row.get("oos_flag", False),
                    sponsored_flag=row.get("sponsored_flag", False),
                    organic_rank=row.get("organic_rank"),
                    buy_box_winner=row.get("buy_box_winner"),
                    price_rrp=float(row["price_rrp"]) if row.get("price_rrp") else None,
                    style_tag=row.get("style_tag"),
                    style_confidence=float(row["style_confidence"]) if row.get("style_confidence") else None,
                ))
            result[key] = snapshots

    return result


def run_report_mode(conn: object, platforms: list[Platform], categories: list[str] | None) -> None:
    all_snapshots = _build_snapshots_from_db(conn, platforms, categories)

    summaries = {
        key: generate_category_summary(snaps)
        for key, snaps in all_snapshots.items()
    }

    text_report = generate_full_report(summaries)
    print(text_report)

    html_report = generate_html_report(summaries)
    send_scrape_report(html_report, "Product Intelligence Report")
    logger.info("Report generated and sent")


def run_oos_mode(conn: object) -> None:
    candidates = get_oos_candidates(conn, threshold=3)
    if not candidates:
        logger.info("No OOS candidates found")
        return

    logger.warning("Found %d OOS candidates", len(candidates))
    send_oos_alert(candidates)
    send_alert(
        f"{len(candidates)} product(s) detected as out-of-stock "
        "for 3+ consecutive scrapes."
    )


def run_refresh_views(conn: object) -> None:
    refresh_materialized_views(conn)
    logger.info("Materialized views refreshed")


def run_full_scrape(
    conn: object,
    platforms: list[Platform],
    categories: list[str] | None,
    dry_run: bool,
) -> None:
    manager = ScraperManager()
    reports = manager.run_full_scrape(platforms, conn, category_filter=categories)

    update_health(last_scrape=datetime.now(timezone.utc))

    for report in reports:
        logger.info(
            "Platform %s: status=%s, products=%d, categories=%d, duration=%.1fs",
            report.platform.value,
            report.status,
            report.products_found,
            report.categories_scraped,
            report.duration_seconds,
        )

    if dry_run:
        logger.info("Dry run mode — skipping notifications")
        return

    all_snapshots = _build_snapshots_from_db(conn, platforms, categories)
    summaries = {
        key: generate_category_summary(snaps)
        for key, snaps in all_snapshots.items()
    }

    html_report = generate_html_report(summaries)
    send_scrape_report(html_report, "Product Intelligence Scrape Complete")

    for report in reports:
        send_scrape_summary(report, summaries)

    update_spreadsheet(all_snapshots, summaries)

    oos_candidates = manager.run_oos_check(conn)
    if oos_candidates:
        send_oos_alert(oos_candidates)
        send_alert(
            f"{len(oos_candidates)} product(s) detected as out-of-stock "
            "for 3+ consecutive scrapes."
        )


def main(argv: list[str] | None = None) -> None:
    args = parse_args(argv)
    platforms = _resolve_platforms(args.platforms)

    scrape_config = load_scrape_config()
    start_health_server(scrape_config.health_port)

    started = time.monotonic()
    logger.info("Product Intelligence Scraper starting")

    conn = get_connection()
    update_health(db_connected=True)

    try:
        init_schema(conn)

        if args.refresh_views:
            run_refresh_views(conn)
        elif args.oos_check:
            run_oos_mode(conn)
        elif args.report:
            run_report_mode(conn, platforms, args.categories)
        else:
            run_full_scrape(conn, platforms, args.categories, args.dry_run)

    except Exception:
        logger.error("Fatal error", exc_info=True)
        update_health(db_connected=False)
        sys.exit(1)
    finally:
        conn.close()

    elapsed = time.monotonic() - started
    logger.info("Completed in %.1f seconds", elapsed)


if __name__ == "__main__":
    main()
