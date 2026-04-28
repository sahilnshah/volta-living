from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Any

import requests
from bs4 import BeautifulSoup

from src.config import WAYFAIR_BASE_URL, WAYFAIR_CATEGORY_URLS
from src.models import Platform, ProductSnapshot, classify_price_tier
from src.scrapers.base import BaseScraper
from src.utils.rate_limiter import RateLimiter
from src.utils.retry import with_retry
from src.utils.user_agents import get_random_ua

logger = logging.getLogger(__name__)

MIN_VALID_PRODUCTS = 5


class WayfairScraper(BaseScraper):
    def __init__(self, rate_limiter: RateLimiter | None = None, timeout: int = 30) -> None:
        self._rate_limiter = rate_limiter or RateLimiter()
        self._timeout = timeout
        self._session = requests.Session()
        self._method_used = "requests"
        self._playwright_browser: Any = None
        self._playwright_instance: Any = None

    def scrape_category(
        self,
        category_l1: str,
        category_l2: str,
        url_path: str,
        top_n: int = 30,
    ) -> list[ProductSnapshot]:
        snapshots = self._scrape_via_requests(category_l1, category_l2, url_path, top_n)

        if len(snapshots) < MIN_VALID_PRODUCTS:
            logger.warning(
                "Requests yielded only %d products for %s, falling back to Playwright",
                len(snapshots),
                category_l2,
            )
            snapshots = self._scrape_via_playwright(category_l1, category_l2, url_path, top_n)
            self._method_used = "playwright"

        return snapshots

    @with_retry(max_retries=3, backoff_base=2.0)
    def _scrape_via_requests(
        self,
        category_l1: str,
        category_l2: str,
        url_path: str,
        top_n: int,
    ) -> list[ProductSnapshot]:
        self._rate_limiter.wait()
        url = f"{WAYFAIR_BASE_URL}{url_path}"
        headers = {
            "User-Agent": get_random_ua(),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-GB,en;q=0.9",
        }

        resp = self._session.get(url, headers=headers, timeout=self._timeout)
        resp.raise_for_status()

        return self._parse_listing_html(resp.text, category_l1, category_l2, top_n)

    def _parse_listing_html(
        self,
        html: str,
        category_l1: str,
        category_l2: str,
        top_n: int,
    ) -> list[ProductSnapshot]:
        soup = BeautifulSoup(html, "lxml")
        cards = soup.select("[data-hb-id='ProductCard'], .ProductCard, .s-result-item")
        now = datetime.now(timezone.utc)
        snapshots: list[ProductSnapshot] = []

        for rank, card in enumerate(cards[:top_n], start=1):
            try:
                snapshot = self._parse_product_card(card, category_l1, category_l2, rank, now)
                if snapshot is not None:
                    snapshots.append(snapshot)
            except Exception:
                logger.debug("Failed to parse card at rank %d for %s", rank, category_l2, exc_info=True)

        return snapshots

    def _parse_product_card(
        self,
        card: Any,
        category_l1: str,
        category_l2: str,
        rank: int,
        timestamp: datetime,
    ) -> ProductSnapshot | None:
        name_el = card.select_one("[data-hb-id='ProductName'], .ProductCard-name, a.ProductCard__name")
        if name_el is None:
            return None
        name = name_el.get_text(strip=True)

        price_el = card.select_one("[data-hb-id='PriceDisplay'], .ProductCard-price, .SFPrice")
        price_text = price_el.get_text(strip=True) if price_el else "0"
        price = self._extract_price(price_text)

        link_el = card.select_one("a[href]")
        product_url = link_el["href"] if link_el else ""
        if product_url and not product_url.startswith("http"):
            product_url = f"{WAYFAIR_BASE_URL}{product_url}"

        product_id = self._extract_product_id_from_url(product_url)

        img_el = card.select_one("img[src], img[data-src]")
        image_url = ""
        if img_el:
            image_url = img_el.get("src", "") or img_el.get("data-src", "")

        rating_el = card.select_one("[data-hb-id='RatingStars'], .ProductRating, .star-rating")
        rating = self._extract_rating(rating_el)

        review_el = card.select_one("[data-hb-id='ReviewCount'], .ProductReviewCount")
        review_count = self._extract_number(review_el.get_text(strip=True) if review_el else "0")

        sponsored = self._detect_sponsored(card)

        delivery_el = card.select_one("[data-hb-id='DeliveryBadge'], .DeliveryBadge")
        delivery_badge = delivery_el.get_text(strip=True) if delivery_el else None

        oos = self._detect_oos(card)

        brand_el = card.select_one("[data-hb-id='ProductBrand'], .ProductCard-brand")
        brand_name = brand_el.get_text(strip=True) if brand_el else ""

        return ProductSnapshot(
            product_id=product_id,
            platform=Platform.WAYFAIR_UK,
            category_l1=category_l1,
            category_l2=category_l2,
            rank_current=rank,
            price_current=price,
            price_tier=classify_price_tier(price),
            review_count=review_count,
            review_rating=rating,
            image_count=1 if image_url else 0,
            image_urls=(image_url,) if image_url else (),
            scrape_timestamp=timestamp,
            product_name=name,
            brand_name=brand_name,
            product_url=product_url,
            delivery_badge=delivery_badge,
            oos_flag=oos,
            sponsored_flag=sponsored,
            organic_rank=None if sponsored else rank,
        )

    def _scrape_via_playwright(
        self,
        category_l1: str,
        category_l2: str,
        url_path: str,
        top_n: int,
    ) -> list[ProductSnapshot]:
        from playwright.sync_api import sync_playwright
        import os

        pw = sync_playwright().start()
        self._playwright_instance = pw

        profile_dir = os.environ.get("BROWSER_PROFILE_DIR", "/tmp/wayfair_profile")
        os.makedirs(profile_dir, exist_ok=True)

        context = pw.chromium.launch_persistent_context(
            profile_dir,
            headless=False,
            viewport={"width": 1920, "height": 1080},
            locale="en-GB",
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ],
        )
        self._playwright_browser = context

        page = context.pages[0] if context.pages else context.new_page()

        url = f"{WAYFAIR_BASE_URL}{url_path}"
        page.goto(url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(5000)

        for _ in range(5):
            page.evaluate("window.scrollBy(0, window.innerHeight)")
            page.wait_for_timeout(800)

        html = page.content()
        context.close()

        return self._parse_listing_html(html, category_l1, category_l2, top_n)

    @with_retry(max_retries=2, backoff_base=2.0)
    def scrape_product_detail(self, product_url: str) -> dict:
        self._rate_limiter.wait()
        headers = {"User-Agent": get_random_ua(), "Accept-Language": "en-GB,en;q=0.9"}
        resp = self._session.get(product_url, headers=headers, timeout=self._timeout)
        resp.raise_for_status()

        soup = BeautifulSoup(resp.text, "lxml")

        gallery_images = soup.select(
            "[data-hb-id='GalleryImage'] img, .ProductDetailImageCarousel img, "
            ".ImageCarousel img"
        )
        image_urls = tuple(
            img.get("src", "") or img.get("data-src", "")
            for img in gallery_images
            if img.get("src") or img.get("data-src")
        )

        dims = self._extract_spec(soup, r"(?:dimensions?|size)", r"[\d.]+\s*x\s*[\d.]+")
        weight = self._extract_spec(soup, r"weight", r"[\d.]+")
        material = self._extract_spec_text(soup, r"material")
        brand = self._extract_spec_text(soup, r"brand|manufacturer")

        delivery_el = soup.select_one("[data-hb-id='DeliveryMessage'], .DeliveryEstimate")
        delivery_min, delivery_max = self._parse_delivery_days(
            delivery_el.get_text(strip=True) if delivery_el else ""
        )

        return {
            "image_count": len(image_urls),
            "image_urls": image_urls,
            "dimensions_cm": dims,
            "weight_kg": float(weight) if weight else None,
            "material_raw": material,
            "brand_name": brand or "",
            "delivery_days_min": delivery_min,
            "delivery_days_max": delivery_max,
        }

    def close(self) -> None:
        self._session.close()
        if self._playwright_browser is not None:
            self._playwright_browser.close()
            self._playwright_browser = None
        if self._playwright_instance is not None:
            self._playwright_instance.stop()
            self._playwright_instance = None

    @property
    def method_used(self) -> str:
        return self._method_used

    @staticmethod
    def get_category_urls() -> dict[str, str]:
        return dict(WAYFAIR_CATEGORY_URLS)

    @staticmethod
    def _extract_price(text: str) -> float:
        cleaned = re.sub(r"[^\d.]", "", text)
        try:
            return float(cleaned)
        except ValueError:
            return 0.0

    @staticmethod
    def _extract_product_id_from_url(url: str) -> str:
        match = re.search(r"/([A-Z0-9]{4,}(?:-[A-Z0-9]+)*)", url)
        if match:
            return match.group(1)
        match = re.search(r"piid=(\d+)", url)
        if match:
            return match.group(1)
        return url.split("/")[-1].split("?")[0] if url else "unknown"

    @staticmethod
    def _extract_rating(el: Any) -> float:
        if el is None:
            return 0.0
        aria = el.get("aria-label", "")
        match = re.search(r"([\d.]+)\s*(?:out of|/)\s*5", aria)
        if match:
            return float(match.group(1))
        text = el.get_text(strip=True)
        match = re.search(r"([\d.]+)", text)
        return float(match.group(1)) if match else 0.0

    @staticmethod
    def _extract_number(text: str) -> int:
        cleaned = re.sub(r"[^\d]", "", text)
        return int(cleaned) if cleaned else 0

    @staticmethod
    def _detect_sponsored(card: Any) -> bool:
        text = card.get_text(strip=True).lower()
        return "sponsored" in text or "ad" in card.get("class", [])

    @staticmethod
    def _detect_oos(card: Any) -> bool:
        text = card.get_text(strip=True).lower()
        return "out of stock" in text or "sold out" in text or "unavailable" in text

    @staticmethod
    def _extract_spec(soup: Any, label_pattern: str, value_pattern: str) -> str | None:
        specs = soup.select("tr, .SpecificationTable-row, [data-hb-id='Specification']")
        for spec in specs:
            text = spec.get_text(strip=True)
            if re.search(label_pattern, text, re.IGNORECASE):
                match = re.search(value_pattern, text)
                if match:
                    return match.group(0)
        return None

    @staticmethod
    def _extract_spec_text(soup: Any, label_pattern: str) -> str | None:
        specs = soup.select("tr, .SpecificationTable-row, [data-hb-id='Specification']")
        for spec in specs:
            cells = spec.select("td, .SpecificationTable-cell, span")
            if len(cells) >= 2:
                label = cells[0].get_text(strip=True)
                if re.search(label_pattern, label, re.IGNORECASE):
                    return cells[1].get_text(strip=True)
        return None

    @staticmethod
    def _parse_delivery_days(text: str) -> tuple[int | None, int | None]:
        if not text:
            return None, None
        numbers = re.findall(r"\d+", text)
        if len(numbers) >= 2:
            return int(numbers[0]), int(numbers[1])
        if len(numbers) == 1:
            return int(numbers[0]), int(numbers[0])
        return None, None
