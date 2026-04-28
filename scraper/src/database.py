from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any

import psycopg2
import psycopg2.extras

from src.config import INIT_SQL_PATH, load_db_config
from src.models import Platform, Product, ProductSnapshot

logger = logging.getLogger(__name__)


def get_connection() -> psycopg2.extensions.connection:
    cfg = load_db_config()
    conn = psycopg2.connect(cfg.dsn)
    conn.autocommit = False
    return conn


def init_schema(conn: psycopg2.extensions.connection) -> None:
    sql = INIT_SQL_PATH.read_text(encoding="utf-8")
    with conn.cursor() as cur:
        cur.execute(sql)
    conn.commit()
    logger.info("Database schema initialised")


def get_platform_id(conn: psycopg2.extensions.connection, platform: Platform) -> int:
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM platforms WHERE name = %s", (platform.value,))
        row = cur.fetchone()
        if row is None:
            raise ValueError(f"Platform {platform.value} not found in database")
        return row[0]


def get_category_id(
    conn: psycopg2.extensions.connection,
    platform_id: int,
    category_l2: str,
) -> int:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id FROM categories WHERE platform_id = %s AND category_l2 = %s",
            (platform_id, category_l2),
        )
        row = cur.fetchone()
        if row is None:
            raise ValueError(
                f"Category '{category_l2}' not found for platform_id={platform_id}"
            )
        return row[0]


def upsert_product(conn: psycopg2.extensions.connection, product: Product) -> int:
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO products (
                product_id, platform_id, name, brand_name, product_url,
                variant_parent_id, variant_type, image_url_primary,
                dimensions_cm, weight_kg, material_raw
            )
            VALUES (
                %s,
                (SELECT id FROM platforms WHERE name = %s),
                %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
            ON CONFLICT (product_id, platform_id) DO UPDATE SET
                name = EXCLUDED.name,
                brand_name = EXCLUDED.brand_name,
                product_url = EXCLUDED.product_url,
                variant_parent_id = EXCLUDED.variant_parent_id,
                variant_type = EXCLUDED.variant_type,
                image_url_primary = EXCLUDED.image_url_primary,
                dimensions_cm = EXCLUDED.dimensions_cm,
                weight_kg = EXCLUDED.weight_kg,
                material_raw = EXCLUDED.material_raw
            RETURNING id
            """,
            (
                product.product_id,
                product.platform.value,
                product.name,
                product.brand_name,
                product.product_url,
                product.variant_parent_id,
                product.variant_type,
                product.image_url_primary,
                product.dimensions_cm,
                product.weight_kg,
                product.material_raw,
            ),
        )
        row = cur.fetchone()
        conn.commit()
        return row[0]


def insert_snapshot(
    conn: psycopg2.extensions.connection,
    product_id_fk: int,
    snapshot: ProductSnapshot,
    run_id: int,
) -> None:
    platform_id = get_platform_id(conn, snapshot.platform)
    category_id = get_category_id(conn, platform_id, snapshot.category_l2)

    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO product_snapshots (
                product_id_fk, category_id, scrape_run_id,
                rank_current, organic_rank, sponsored_flag,
                price_current, price_rrp, price_tier,
                review_count, review_rating,
                delivery_days_min, delivery_days_max, delivery_badge,
                oos_flag, buy_box_winner,
                image_count, image_urls,
                style_tag, style_confidence, scrape_timestamp
            )
            VALUES (
                %s, %s, %s,
                %s, %s, %s,
                %s, %s, %s,
                %s, %s,
                %s, %s, %s,
                %s, %s,
                %s, %s,
                %s, %s, %s
            )
            """,
            (
                product_id_fk,
                category_id,
                run_id,
                snapshot.rank_current,
                snapshot.organic_rank,
                snapshot.sponsored_flag,
                snapshot.price_current,
                snapshot.price_rrp,
                snapshot.price_tier.value,
                snapshot.review_count,
                snapshot.review_rating,
                snapshot.delivery_days_min,
                snapshot.delivery_days_max,
                snapshot.delivery_badge,
                snapshot.oos_flag,
                snapshot.buy_box_winner,
                snapshot.image_count,
                json.dumps(list(snapshot.image_urls)),
                snapshot.style_tag,
                snapshot.style_confidence,
                snapshot.scrape_timestamp,
            ),
        )
    conn.commit()


def insert_scrape_run(conn: psycopg2.extensions.connection, platform: Platform) -> int:
    platform_id = get_platform_id(conn, platform)
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO scrape_runs (platform_id, started_at, status)
            VALUES (%s, %s, 'running')
            RETURNING id
            """,
            (platform_id, datetime.now(timezone.utc)),
        )
        row = cur.fetchone()
        conn.commit()
        return row[0]


def update_scrape_run(
    conn: psycopg2.extensions.connection,
    run_id: int,
    *,
    status: str,
    products_found: int,
    categories_scraped: int,
    scraper_method: str,
    error_message: str | None,
    duration_seconds: float,
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE scrape_runs
            SET completed_at = %s,
                status = %s,
                products_found = %s,
                categories_scraped = %s,
                scraper_method = %s,
                error_message = %s,
                duration_seconds = %s
            WHERE id = %s
            """,
            (
                datetime.now(timezone.utc),
                status,
                products_found,
                categories_scraped,
                scraper_method,
                error_message,
                duration_seconds,
                run_id,
            ),
        )
    conn.commit()


def get_latest_snapshots(
    conn: psycopg2.extensions.connection,
    platform: str,
    category_l2: str,
    limit: int = 30,
) -> list[dict[str, Any]]:
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            """
            SELECT ps.*, p.product_id, p.name AS product_name, p.brand_name, p.product_url
            FROM product_snapshots ps
            JOIN products p ON p.id = ps.product_id_fk
            JOIN categories c ON c.id = ps.category_id
            JOIN platforms pl ON pl.id = p.platform_id
            WHERE pl.name = %s AND c.category_l2 = %s
            ORDER BY ps.scrape_timestamp DESC, ps.rank_current ASC
            LIMIT %s
            """,
            (platform, category_l2, limit),
        )
        return [dict(row) for row in cur.fetchall()]


def get_product_history(
    conn: psycopg2.extensions.connection,
    product_id_fk: int,
    days: int = 30,
) -> list[dict[str, Any]]:
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            """
            SELECT ps.*, c.category_l2
            FROM product_snapshots ps
            JOIN categories c ON c.id = ps.category_id
            WHERE ps.product_id_fk = %s
              AND ps.scrape_timestamp >= NOW() - make_interval(days => %s)
            ORDER BY ps.scrape_timestamp DESC
            """,
            (product_id_fk, days),
        )
        return [dict(row) for row in cur.fetchall()]


def get_price_band_distribution(
    conn: psycopg2.extensions.connection,
    platform: str,
    category_l2: str,
) -> dict[str, int]:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT ps.price_tier, COUNT(*) AS cnt
            FROM product_snapshots ps
            JOIN categories c ON c.id = ps.category_id
            JOIN platforms pl ON pl.id = c.platform_id
            WHERE pl.name = %s AND c.category_l2 = %s
              AND ps.scrape_timestamp >= NOW() - INTERVAL '1 day'
            GROUP BY ps.price_tier
            """,
            (platform, category_l2),
        )
        return {row[0]: row[1] for row in cur.fetchall()}


def refresh_materialized_views(conn: psycopg2.extensions.connection) -> None:
    views = (
        "mv_rank_delta",
        "mv_review_velocity",
        "mv_rank_30d_avg",
        "mv_white_space",
    )
    with conn.cursor() as cur:
        for view in views:
            cur.execute(f"REFRESH MATERIALIZED VIEW {view}")
            logger.info("Refreshed materialized view %s", view)
    conn.commit()


def get_oos_candidates(
    conn: psycopg2.extensions.connection,
    threshold: int = 3,
) -> list[dict[str, Any]]:
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            """
            SELECT oe.*, p.product_id, p.name AS product_name, pl.name AS platform_name
            FROM oos_events oe
            JOIN products p ON p.id = oe.product_id_fk
            JOIN platforms pl ON pl.id = p.platform_id
            WHERE oe.consecutive_scrapes >= %s
              AND oe.resolved_at IS NULL
              AND oe.alert_sent = FALSE
            ORDER BY oe.consecutive_scrapes DESC
            """,
            (threshold,),
        )
        return [dict(row) for row in cur.fetchall()]
