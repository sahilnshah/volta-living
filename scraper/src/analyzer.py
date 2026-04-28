from __future__ import annotations

from datetime import datetime, timezone
from html import escape

from src.models import (
    CategorySummary,
    PriceTier,
    ProductSnapshot,
    classify_price_tier,
)

classify_price_tier = classify_price_tier


def generate_category_summary(snapshots: list[ProductSnapshot]) -> CategorySummary:
    if not snapshots:
        return CategorySummary(
            total_products=0,
            price_tier_distribution={},
            avg_price=0.0,
            min_price=0.0,
            max_price=0.0,
            avg_image_count=0.0,
            min_images=0,
            max_images=0,
            avg_rating=0.0,
            avg_review_count=0.0,
            top_5_by_reviews=(),
            top_5_by_rating=(),
            sponsored_count=0,
            organic_count=0,
        )

    prices = tuple(s.price_current for s in snapshots)
    image_counts = tuple(s.image_count for s in snapshots)
    ratings = tuple(s.review_rating for s in snapshots)
    review_counts = tuple(s.review_count for s in snapshots)

    tier_dist: dict[str, int] = {}
    for s in snapshots:
        tier_key = s.price_tier.value
        tier_dist = {**tier_dist, tier_key: tier_dist.get(tier_key, 0) + 1}

    sorted_by_reviews = tuple(sorted(snapshots, key=lambda s: s.review_count, reverse=True))
    sorted_by_rating = tuple(
        sorted(snapshots, key=lambda s: (s.review_rating, s.review_count), reverse=True)
    )

    sponsored = sum(1 for s in snapshots if s.sponsored_flag)

    return CategorySummary(
        total_products=len(snapshots),
        price_tier_distribution=tier_dist,
        avg_price=sum(prices) / len(prices),
        min_price=min(prices),
        max_price=max(prices),
        avg_image_count=sum(image_counts) / len(image_counts),
        min_images=min(image_counts),
        max_images=max(image_counts),
        avg_rating=sum(ratings) / len(ratings),
        avg_review_count=sum(review_counts) / len(review_counts),
        top_5_by_reviews=sorted_by_reviews[:5],
        top_5_by_rating=sorted_by_rating[:5],
        sponsored_count=sponsored,
        organic_count=len(snapshots) - sponsored,
    )


def generate_full_report(summaries: dict[str, CategorySummary]) -> str:
    lines: list[str] = [
        "=" * 60,
        "PRODUCT INTELLIGENCE REPORT",
        f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
        "=" * 60,
        "",
    ]

    for category, summary in summaries.items():
        lines.extend([
            f"--- {category} ---",
            f"Total Products: {summary.total_products}",
            f"Price Range: £{summary.min_price:.2f} – £{summary.max_price:.2f} "
            f"(avg £{summary.avg_price:.2f})",
            f"Price Tiers: {_format_tier_dist(summary.price_tier_distribution)}",
            f"Avg Rating: {summary.avg_rating:.2f} | "
            f"Avg Reviews: {summary.avg_review_count:.0f}",
            f"Images: {summary.min_images}–{summary.max_images} "
            f"(avg {summary.avg_image_count:.1f})",
            f"Sponsored: {summary.sponsored_count} | "
            f"Organic: {summary.organic_count}",
            "",
            "Top 5 by Reviews:",
        ])

        for i, snap in enumerate(summary.top_5_by_reviews, 1):
            lines.append(
                f"  {i}. {snap.product_id} — "
                f"£{snap.price_current:.2f} — "
                f"{snap.review_count} reviews — "
                f"Rank #{snap.rank_current}"
            )

        lines.extend(["", "Top 5 by Rating:"])
        for i, snap in enumerate(summary.top_5_by_rating, 1):
            lines.append(
                f"  {i}. {snap.product_id} — "
                f"£{snap.price_current:.2f} — "
                f"{snap.review_rating:.1f}/5 — "
                f"Rank #{snap.rank_current}"
            )

        lines.append("")

    return "\n".join(lines)


def generate_html_report(summaries: dict[str, CategorySummary]) -> str:
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    sections: list[str] = []

    for category, summary in summaries.items():
        top_reviews_rows = _build_product_rows(summary.top_5_by_reviews)
        top_rating_rows = _build_product_rows(summary.top_5_by_rating)

        tier_badges = " ".join(
            f'<span style="display:inline-block;padding:2px 8px;margin:2px;'
            f'border-radius:4px;font-size:12px;color:#fff;'
            f'background:{_tier_colour(tier)}">'
            f"{tier}: {count}</span>"
            for tier, count in summary.price_tier_distribution.items()
        )

        sections.append(f"""
        <div style="margin-bottom:24px;">
          <h2 style="color:#2c3e50;border-bottom:2px solid #3498db;padding-bottom:4px;">
            {escape(category)}
          </h2>
          <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
            <tr>
              <td style="padding:4px 8px;"><strong>Products:</strong> {summary.total_products}</td>
              <td style="padding:4px 8px;"><strong>Avg Price:</strong> £{summary.avg_price:.2f}</td>
              <td style="padding:4px 8px;"><strong>Price Range:</strong> £{summary.min_price:.2f} – £{summary.max_price:.2f}</td>
            </tr>
            <tr>
              <td style="padding:4px 8px;"><strong>Avg Rating:</strong> {summary.avg_rating:.2f}</td>
              <td style="padding:4px 8px;"><strong>Avg Reviews:</strong> {summary.avg_review_count:.0f}</td>
              <td style="padding:4px 8px;"><strong>Images:</strong> {summary.min_images}–{summary.max_images} (avg {summary.avg_image_count:.1f})</td>
            </tr>
            <tr>
              <td colspan="3" style="padding:4px 8px;"><strong>Sponsored:</strong> {summary.sponsored_count} | <strong>Organic:</strong> {summary.organic_count}</td>
            </tr>
          </table>
          <div style="margin-bottom:8px;">{tier_badges}</div>
          <h3 style="color:#2c3e50;">Top 5 by Reviews</h3>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <tr style="background:#ecf0f1;"><th style="padding:6px;text-align:left;">Rank</th><th style="padding:6px;text-align:left;">Product</th><th style="padding:6px;text-align:right;">Price</th><th style="padding:6px;text-align:right;">Rating</th><th style="padding:6px;text-align:right;">Reviews</th></tr>
            {top_reviews_rows}
          </table>
          <h3 style="color:#2c3e50;">Top 5 by Rating</h3>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <tr style="background:#ecf0f1;"><th style="padding:6px;text-align:left;">Rank</th><th style="padding:6px;text-align:left;">Product</th><th style="padding:6px;text-align:right;">Price</th><th style="padding:6px;text-align:right;">Rating</th><th style="padding:6px;text-align:right;">Reviews</th></tr>
            {top_rating_rows}
          </table>
        </div>
        """)

    body = "\n".join(sections)
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;max-width:800px;margin:0 auto;padding:16px;">
  <h1 style="color:#2c3e50;">Product Intelligence Report</h1>
  <p style="color:#7f8c8d;">Generated: {timestamp}</p>
  {body}
</body></html>"""


def _format_tier_dist(dist: dict[str, int]) -> str:
    return ", ".join(f"{tier}={count}" for tier, count in dist.items())


def _tier_colour(tier: str) -> str:
    colours = {
        "low": "#27ae60",
        "mid": "#f39c12",
        "high": "#e67e22",
        "premium": "#e74c3c",
    }
    return colours.get(tier, "#95a5a6")


def _build_product_rows(snapshots: tuple[ProductSnapshot, ...]) -> str:
    rows: list[str] = []
    for snap in snapshots:
        rows.append(
            f'<tr style="border-bottom:1px solid #ddd;">'
            f'<td style="padding:6px;">#{snap.rank_current}</td>'
            f'<td style="padding:6px;">{escape(snap.product_id)}</td>'
            f'<td style="padding:6px;text-align:right;">£{snap.price_current:.2f}</td>'
            f'<td style="padding:6px;text-align:right;">{snap.review_rating:.1f}</td>'
            f'<td style="padding:6px;text-align:right;">{snap.review_count}</td>'
            f"</tr>"
        )
    return "\n".join(rows)
