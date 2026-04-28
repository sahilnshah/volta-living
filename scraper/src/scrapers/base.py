from __future__ import annotations

from abc import ABC, abstractmethod

from src.models import ProductSnapshot


class BaseScraper(ABC):
    @abstractmethod
    def scrape_category(
        self,
        category_l1: str,
        category_l2: str,
        url_path: str,
        top_n: int = 30,
    ) -> list[ProductSnapshot]:
        ...

    @abstractmethod
    def scrape_product_detail(self, product_url: str) -> dict:
        ...

    @abstractmethod
    def close(self) -> None:
        ...
