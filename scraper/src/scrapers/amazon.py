from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Any

import requests
from bs4 import BeautifulSoup

from src.config import AMAZON_BASE_URL, AMAZON_CATEGORY_URLS
from src.models import Platform, ProductSnapshot, classify_price_tier
from src.scrapers.base import BaseScraper
from src.utils.rate_limiter import RateLimiter
from src.utils.retry import with_retry
from src.utils.user_agents import get_random_ua

logger = logging.getLogger(__name__)

MIN_VALID_PRODUCTS = 5


class AmazonScraper(BaseScraper):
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
        url = f"{AMAZON_BASE_URL}{url_path}"
        headers = {
            "User-Agent": get_random_ua(),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-GB,en;q=0.9",
            "Accept-Encoding": "gzip, deflate, br",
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
        cards = soup.select('div[data-component-type="s-search-result"]')
        now = datetime.now(timezone.utc)
        snapshots: list[ProductSnapshot] = []
        organic_counter = 0

        for rank, card in enumerate(cards[:top_n], start=1):
            try:
                snapshot = self._parse_product_card(
                    card, category_l1, category_l2, rank, now, organic_counter
                )
                if snapshot is not None:
                    if not snapshot.sponsored_flag:
                        organic_counter += 1
                    snapshots.append(snapshot)
            except Exception:
                logger.debug(
                    "Failed to parse card at rank %d for %s",
                    rank, category_l2, exc_info=True,
                )

        return snapshots

    def _parse_product_card(
        self,
        card: Any,
        category_l1: str,
        category_l2: str,
        rank: int,
        timestamp: datetime,
        organic_counter: int,
    ) -> ProductSnapshot | None:
        asin = card.get("data-asin", "")
        if not asin:
            return None

        name_el = card.select_one(
            "h2 a span, h2 span.a-text-normal, .a-size-medium.a-color-base"
        )
        name = name_el.get_text(strip=True) if name_el else ""
        if not name:
            return None

        price_el = card.select_one(".a-price .a-offscreen")
        price_text = price_el.get_text(strip=True) if price_el else "0"
        price = self._extract_price(price_text)

        rrp_el = card.select_one(
            ".a-price[data-a-strike] .a-offscreen, "
            "span.a-price.a-text-price .a-offscreen"
        )
        price_rrp = self._extract_price(rrp_el.get_text(strip=True)) if rrp_el else None

        link_el = card.select_one("h2 a[href]")
        product_url = ""
        if link_el:
            href = link_el.get("href", "")
            product_url = href if href.startswith("http") else f"{AMAZON_BASE_URL}{href}"

        img_el = card.select_one("img.s-image")
        image_url = img_el.get("src", "") if img_el else ""

        rating_el = card.select_one("span.a-icon-alt")
        rating = self._extract_rating_from_text(
            rating_el.get_text(strip=True) if rating_el else ""
        )

        review_el = card.select_one(
            'span[data-component-type="s-client-side-analytics"] span.a-size-base, '
            "a .a-size-base"
        )
        review_count = self._extract_number(
            review_el.get_text(strip=True) if review_el else "0"
        )

        sponsored = self._detect_sponsored(card)
        organic_rank: int | None = None
        if not sponsored:
            organic_rank = organic_counter + 1

        prime = self._detect_prime(card)
        delivery_badge = "Prime" if prime else None

        delivery_min, delivery_max = self._parse_delivery(card)
        oos = self._detect_oos(card)

        brand_el = card.select_one("span.a-size-base-plus, span.a-size-base.a-color-secondary")
        brand_name_text = brand_el.get_text(strip=True) if brand_el else ""

        return ProductSnapshot(
            product_id=asin,
            platform=Platform.AMAZON_UK,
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
            brand_name=brand_name_text,
            product_url=product_url,
            delivery_days_min=delivery_min,
            delivery_days_max=delivery_max,
            delivery_badge=delivery_badge,
            oos_flag=oos,
            sponsored_flag=sponsored,
            organic_rank=organic_rank,
            price_rrp=price_rrp,
        )

    def _scrape_via_playwright(
        self,
        category_l1: str,
        category_l2: str,
        url_path: str,
        top_n: int,
    ) -> list[ProductSnapshot]:
        from playwright.sync_api import sync_playwright

        pw = sync_playwright().start()
        self._playwright_instance = pw
        import os
        launch_kwargs: dict = {
            "headless": True,
            "args": [
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
            ],
        }
        chromium_path = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH")
        if chromium_path:
            launch_kwargs["executable_path"] = chromium_path
        browser = pw.chromium.launch(**launch_kwargs)
        self._playwright_browser = browser

        context = browser.new_context(
            user_agent=get_random_ua(),
            viewport={"width": 1920, "height": 1080},
            locale="en-GB",
        )
        page = context.new_page()
        page.add_init_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
        )

        url = f"{AMAZON_BASE_URL}{url_path}"
        page.goto(url, wait_until="networkidle", timeout=60000)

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
            "#altImages img, .imageThumbnail img, #imageBlock img"
        )
        image_urls = tuple(
            self._clean_image_url(img.get("src", ""))
            for img in gallery_images
            if img.get("src") and "sprite" not in img.get("src", "")
        )

        buy_box_el = soup.select_one("#sellerProfileTriggerId, #merchant-info")
        buy_box_winner = buy_box_el.get_text(strip=True) if buy_box_el else None

        dims = self._extract_detail_spec(soup, r"dimensions?|product dimensions")
        weight = self._extract_detail_spec(soup, r"weight|item weight")
        material = self._extract_detail_spec(soup, r"material")
        brand = self._extract_detail_spec(soup, r"brand")

        delivery_el = soup.select_one("#delivery-message, #mir-layout-DELIVERY_BLOCK")
        delivery_text = delivery_el.get_text(strip=True) if delivery_el else ""
        delivery_min, delivery_max = self._parse_delivery_text(delivery_text)

        return {
            "image_count": len(image_urls),
            "image_urls": image_urls,
            "buy_box_winner": buy_box_winner,
            "dimensions_cm": dims,
            "weight_kg": self._parse_weight(weight),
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
        return dict(AMAZON_CATEGORY_URLS)

    @staticmethod
    def _extract_price(text: str) -> float:
        cleaned = re.sub(r"[^\d.]", "", text)
        try:
            return float(cleaned)
        except ValueError:
            return 0.0

    @staticmethod
    def _extract_rating_from_text(text: str) -> float:
        match = re.search(r"([\d.]+)\s*out of\s*5", text)
        return float(match.group(1)) if match else 0.0

    @staticmethod
    def _extract_number(text: str) -> int:
        cleaned = re.sub(r"[^\d]", "", text)
        return int(cleaned) if cleaned else 0

    @staticmethod
    def _detect_sponsored(card: Any) -> bool:
        sponsored_el = card.select_one(
            '.a-color-secondary:contains("Sponsored"), '
            'span[data-component-type="sp-sponsored-result"]'
        )
        if sponsored_el:
            return True
        text = card.get_text(strip=True).lower()
        return "sponsored" in text

    @staticmethod
    def _detect_prime(card: Any) -> bool:
        prime_el = card.select_one("i.a-icon-prime, .a-icon-prime")
        return prime_el is not None

    @staticmethod
    def _detect_oos(card: Any) -> bool:
        text = card.get_text(strip=True).lower()
        return "currently unavailable" in text or "out of stock" in text

    @staticmethod
    def _parse_delivery(card: Any) -> tuple[int | None, int | None]:
        delivery_el = card.select_one(".a-row.a-size-base .a-color-base, .a-text-bold")
        if delivery_el is None:
            return None, None
        text = delivery_el.get_text(strip=True)
        numbers = re.findall(r"\d+", text)
        if len(numbers) >= 2:
            return int(numbers[0]), int(numbers[1])
        if len(numbers) == 1:
            return int(numbers[0]), int(numbers[0])
        return None, None

    @staticmethod
    def _clean_image_url(url: str) -> str:
        return re.sub(r"\._[A-Z]+\d+_", "", url)

    @staticmethod
    def _extract_detail_spec(soup: Any, label_pattern: str) -> str | None:
        rows = soup.select(
            "#productDetails_techSpec_section_1 tr, "
            "#detailBullets_feature_div li, "
            ".a-normal tr"
        )
        for row in rows:
            text = row.get_text(strip=True)
            if re.search(label_pattern, text, re.IGNORECASE):
                cells = row.select("td, span.a-list-item")
                if len(cells) >= 2:
                    return cells[-1].get_text(strip=True)
                parts = text.split(":")
                if len(parts) >= 2:
                    return parts[-1].strip()
        return None

    @staticmethod
    def _parse_weight(text: str | None) -> float | None:
        if not text:
            return None
        match = re.search(r"([\d.]+)\s*kg", text, re.IGNORECASE)
        if match:
            return float(match.group(1))
        match = re.search(r"([\d.]+)\s*g\b", text, re.IGNORECASE)
        if match:
            return float(match.group(1)) / 1000.0
        return None

    @staticmethod
    def _parse_delivery_text(text: str) -> tuple[int | None, int | None]:
        if not text:
            return None, None
        numbers = re.findall(r"\d+", text)
        if len(numbers) >= 2:
            return int(numbers[0]), int(numbers[1])
        if len(numbers) == 1:
            return int(numbers[0]), int(numbers[0])
        return None, None
