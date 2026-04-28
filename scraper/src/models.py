from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from enum import Enum


class Platform(Enum):
    WAYFAIR_UK = "wayfair_uk"
    AMAZON_UK = "amazon_uk"
    DUNELM = "dunelm"
    ARGOS = "argos"


class PriceTier(Enum):
    LOW = "LOW"
    MID = "MID"
    HIGH = "HIGH"
    PREMIUM = "PREMIUM"


class StyleTag(Enum):
    CONTEMPORARY = "Contemporary"
    TRANSITIONAL = "Transitional"
    FARMHOUSE_RUSTIC = "Farmhouse/Rustic"
    INDUSTRIAL = "Industrial"
    MID_CENTURY_MODERN = "Mid-Century Modern"
    SCANDI_MINIMALIST = "Scandi/Minimalist"
    COASTAL_HAMPTONS = "Coastal/Hamptons"
    TRADITIONAL_CLASSIC = "Traditional/Classic"
    BOHEMIAN = "Bohemian"


def classify_price_tier(price: float) -> PriceTier:
    if price < 100:
        return PriceTier.LOW
    if price <= 200:
        return PriceTier.MID
    if price <= 300:
        return PriceTier.HIGH
    return PriceTier.PREMIUM


@dataclass(frozen=True)
class Product:
    product_id: str
    platform: Platform
    name: str
    brand_name: str
    product_url: str
    image_url_primary: str
    variant_parent_id: str | None = None
    variant_type: str | None = None
    dimensions_cm: str | None = None
    weight_kg: float | None = None
    material_raw: str | None = None


@dataclass(frozen=True)
class ProductSnapshot:
    product_id: str
    platform: Platform
    category_l1: str
    category_l2: str
    rank_current: int
    price_current: float
    price_tier: PriceTier
    review_count: int
    review_rating: float
    image_count: int
    image_urls: tuple[str, ...]
    scrape_timestamp: datetime
    product_name: str = ""
    brand_name: str = ""
    product_url: str = ""
    delivery_days_min: int | None = None
    delivery_days_max: int | None = None
    delivery_badge: str | None = None
    oos_flag: bool = False
    sponsored_flag: bool = False
    organic_rank: int | None = None
    buy_box_winner: str | None = None
    price_rrp: float | None = None
    style_tag: str | None = None
    style_confidence: float | None = None


@dataclass(frozen=True)
class CategorySummary:
    total_products: int
    price_tier_distribution: dict[str, int]
    avg_price: float
    min_price: float
    max_price: float
    avg_image_count: float
    min_images: int
    max_images: int
    avg_rating: float
    avg_review_count: float
    top_5_by_reviews: tuple[ProductSnapshot, ...]
    top_5_by_rating: tuple[ProductSnapshot, ...]
    sponsored_count: int
    organic_count: int


@dataclass(frozen=True)
class ScrapeReport:
    platform: Platform
    started_at: datetime
    completed_at: datetime
    status: str
    scraper_method: str
    categories_scraped: int
    products_found: int
    error_message: str | None = None
    duration_seconds: float = 0.0
