from __future__ import annotations

import logging
import time
from datetime import datetime, timezone
from typing import Any

from src.config import CATEGORIES, load_scrape_config
from src.database import (
    get_oos_candidates,
    get_platform_id,
    insert_scrape_run,
    insert_snapshot,
    refresh_materialized_views,
    update_scrape_run,
    upsert_product,
)
from src.models import Platform, Product, ProductSnapshot, ScrapeReport
from src.scrapers.amazon import AmazonScraper
from src.scrapers.base import BaseScraper
from src.scrapers.wayfair import WayfairScraper
from src.utils.rate_limiter import RateLimiter

logger = logging.getLogger(__name__)

SCRAPER_REGISTRY: dict[Platform, type[BaseScraper]] = {
    Platform.WAYFAIR_UK: WayfairScraper,
    Platform.AMAZON_UK: AmazonScraper,
}


def _get_category_urls(platform: Platform) -> dict[str, str]:
    if platform == Platform.WAYFAIR_UK:
        return WayfairScraper.get_category_urls()
    if platform == Platform.AMAZON_UK:
        return AmazonScraper.get_category_urls()
    return {}


def _build_product_from_snapshot(snapshot: ProductSnapshot) -> Product:
    return Product(
        product_id=snapshot.product_id,
        platform=snapshot.platform,
        name=snapshot.product_name,
        brand_name=snapshot.brand_name,
        product_url=snapshot.product_url,
        image_url_primary=snapshot.image_urls[0] if snapshot.image_urls else "",
    )


class ScraperManager:
    def __init__(self) -> None:
        self._scrape_config = load_scrape_config()

    def run_full_scrape(
        self,
        platforms: list[Platform],
        conn: Any,
        category_filter: list[str] | None = None,
    ) -> list[ScrapeReport]:
        reports: list[ScrapeReport] = []

        for platform in platforms:
            scraper_cls = SCRAPER_REGISTRY.get(platform)
            if scraper_cls is None:
                logger.warning("No scraper registered for %s, skipping", platform.value)
                continue

            report = self._scrape_platform(platform, scraper_cls, conn, category_filter)
            reports.append(report)

        try:
            refresh_materialized_views(conn)
        except Exception:
            logger.error("Failed to refresh materialized views", exc_info=True)

        return reports

    def _scrape_platform(
        self,
        platform: Platform,
        scraper_cls: type[BaseScraper],
        conn: Any,
        category_filter: list[str] | None,
    ) -> ScrapeReport:
        started = datetime.now(timezone.utc)
        run_id = insert_scrape_run(conn, platform)
        rate_limiter = RateLimiter(
            min_delay=self._scrape_config.min_delay_seconds,
            max_delay=self._scrape_config.max_delay_seconds,
        )
        scraper = scraper_cls(rate_limiter=rate_limiter, timeout=self._scrape_config.request_timeout_seconds)

        category_urls = _get_category_urls(platform)
        categories_scraped = 0
        total_products = 0
        error_message: str | None = None
        method = "requests"

        try:
            for cat in CATEGORIES:
                cat_l1 = cat["l1"]
                cat_l2 = cat["l2"]

                if category_filter and cat_l2 not in category_filter:
                    continue

                url_path = category_urls.get(cat_l2)
                if not url_path:
                    logger.warning("No URL mapping for %s on %s", cat_l2, platform.value)
                    continue

                logger.info("Scraping %s / %s on %s", cat_l1, cat_l2, platform.value)
                snapshots = scraper.scrape_category(
                    cat_l1, cat_l2, url_path, self._scrape_config.top_n_products
                )

                if hasattr(scraper, "method_used"):
                    method = scraper.method_used

                for snap in snapshots:
                    product = _build_product_from_snapshot(snap)
                    product_id_fk = upsert_product(conn, product)
                    insert_snapshot(conn, product_id_fk, snap, run_id)

                total_products += len(snapshots)
                categories_scraped += 1
                logger.info(
                    "Scraped %d products for %s / %s",
                    len(snapshots), cat_l2, platform.value,
                )

        except Exception as exc:
            error_message = str(exc)
            logger.error("Scrape failed for %s: %s", platform.value, exc, exc_info=True)
        finally:
            scraper.close()

        completed = datetime.now(timezone.utc)
        duration = (completed - started).total_seconds()
        status = "success" if error_message is None else "failed"

        update_scrape_run(
            conn,
            run_id,
            status=status,
            products_found=total_products,
            categories_scraped=categories_scraped,
            scraper_method=method,
            error_message=error_message,
            duration_seconds=duration,
        )

        return ScrapeReport(
            platform=platform,
            started_at=started,
            completed_at=completed,
            status=status,
            scraper_method=method,
            categories_scraped=categories_scraped,
            products_found=total_products,
            error_message=error_message,
            duration_seconds=duration,
        )

    def run_oos_check(self, conn: Any) -> list[dict]:
        candidates = get_oos_candidates(conn, threshold=3)
        if candidates:
            logger.warning("Found %d OOS candidates requiring alerts", len(candidates))
        return candidates
