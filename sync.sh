#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")"

echo "Starting sync at $(date)"

python3 << 'PYEOF'
from playwright.sync_api import sync_playwright
import json, re, os, time, psycopg2, requests
from datetime import datetime, timezone
from bs4 import BeautifulSoup

PROFILE_DIR = "/tmp/wayfair_browser_profile"
AMZ_PROFILE = "/tmp/amazon_browser_profile"
os.makedirs(PROFILE_DIR, exist_ok=True)
os.makedirs(AMZ_PROFILE, exist_ok=True)

DB_PARAMS = {
    "host": os.environ.get("DB_HOST", "localhost"),
    "port": int(os.environ.get("DB_PORT", "5432")),
    "dbname": os.environ.get("DB_NAME", "product_intel"),
    "user": os.environ.get("DB_USER", "scraper"),
    "password": os.environ.get("DB_PASSWORD", "pr0duct-1ntel-2026"),
}

def classify_tier(price):
    if price < 100: return "LOW"
    if price <= 200: return "MID"
    if price <= 300: return "HIGH"
    return "PREMIUM"

def classify_style(name):
    n = name.lower()
    rules = [
        ("Mid-Century Modern", r"mid.century|tapered|walnut|teak|retro"),
        ("Scandi/Minimalist", r"scandi|nordic|minimalist|birch|pine|simple"),
        ("Industrial", r"industrial|iron|pipe|raw|steel|reclaimed|loft"),
        ("Farmhouse/Rustic", r"farmhouse|rustic|distressed|barn|country|cottage"),
        ("Coastal/Hamptons", r"coastal|hamptons|nautical|beach|rattan|wicker"),
        ("Bohemian", r"bohemian|boho|macrame|ethnic|tribal|moroccan|kilim"),
        ("Traditional/Classic", r"traditional|classic|ornate|antique|victorian|carved|mahogany"),
        ("Transitional", r"wood|oak|solid|natural|bamboo|mango"),
        ("Contemporary", r"glass|chrome|metal|gloss|led|modern|sleek|geometric|velvet|fabric|upholster"),
    ]
    for style, pattern in rules:
        if re.search(pattern, n):
            return style
    return "Contemporary"

def extract_brand_from_name(name):
    words = name.split()
    brand_words = []
    for w in words:
        if w.isupper() and len(w) > 1:
            brand_words.append(w)
        elif w[0:1].isupper() and len(w) <= 12 and not any(c.isdigit() for c in w):
            brand_words.append(w)
            if len(brand_words) >= 2:
                break
        else:
            break
    brand = ' '.join(brand_words)
    skip = ['The', 'A', 'An', 'Set', 'Pack', 'Pair', 'Large', 'Small', 'Round', 'Square',
            'Modern', 'Vintage', 'Luxury', 'Premium', 'Ultra', 'Extra', 'Super', 'New']
    if brand in skip or len(brand) <= 1:
        return ""
    return brand

def save_products(cur, products, platform_name, category_l2, run_id):
    cur.execute("SELECT id FROM platforms WHERE name = %s", (platform_name,))
    row = cur.fetchone()
    if not row:
        print(f"    WARNING: platform {platform_name} not found")
        return 0
    platform_id = row[0]
    cur.execute("SELECT id FROM categories WHERE platform_id = %s AND category_l2 = %s", (platform_id, category_l2))
    row = cur.fetchone()
    if not row:
        print(f"    WARNING: category {category_l2} not found for {platform_name}")
        return 0
    category_id = row[0]
    saved = 0
    for p in products:
        brand = p.get("brand", "")
        if not brand and platform_name == "amazon_uk":
            brand = extract_brand_from_name(p["name"])
        style = classify_style(p["name"])
        url = p.get("url", "")
        if platform_name == "amazon_uk" and not url:
            url = f"https://www.amazon.co.uk/dp/{p['product_id']}"
        cur.execute("""
            INSERT INTO products (product_id, platform_id, name, brand_name, product_url, image_url_primary)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (product_id, platform_id)
            DO UPDATE SET name = EXCLUDED.name, brand_name = COALESCE(NULLIF(EXCLUDED.brand_name, ''), products.brand_name),
                product_url = EXCLUDED.product_url, image_url_primary = EXCLUDED.image_url_primary
            RETURNING id
        """, (p["product_id"], platform_id, p["name"][:500], brand, url[:1000], p.get("image_url", "")[:1000]))
        product_fk = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO product_snapshots (product_id_fk, category_id, scrape_run_id, rank_current, price_current, price_tier,
                review_count, review_rating, image_count, image_urls, sponsored_flag, delivery_badge, style_tag, style_confidence, scrape_timestamp)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (product_fk, category_id, run_id, p["rank"], p["price"], classify_tier(p["price"]),
              p.get("reviews", 0), p.get("rating", 0), p.get("image_count", 0),
              json.dumps([p.get("image_url", "")]), p.get("sponsored", False),
              p.get("delivery", None), style, 0.65, datetime.now(timezone.utc)))
        saved += 1
    return saved

conn = psycopg2.connect(**DB_PARAMS)
conn.autocommit = True
cur = conn.cursor()

# Ensure pg_trgm exists
cur.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

WAYFAIR_CATEGORIES = {
    "Coffee Tables": "/keyword.php?keyword=coffee+tables&sortby=bestselling",
    "Dining Chairs": "/keyword.php?keyword=dining+chairs&sortby=bestselling",
    "Rugs": "/keyword.php?keyword=rugs&sortby=bestselling",
    "Home Office": "/keyword.php?keyword=home+office+desk&sortby=bestselling",
    "Side Tables": "/keyword.php?keyword=side+tables&sortby=bestselling",
    "Bedsheets & Linens": "/keyword.php?keyword=bed+sheets+linen&sortby=bestselling",
}

AMAZON_CATEGORIES = {
    "Coffee Tables": "/s?k=coffee+tables&s=review-rank",
    "Dining Chairs": "/s?k=dining+chairs&s=review-rank",
    "Rugs": "/s?k=rugs&s=review-rank",
    "Home Office": "/s?k=home+office+desk&s=review-rank",
    "Side Tables": "/s?k=side+tables&s=review-rank",
    "Bedsheets & Linens": "/s?k=bedsheets+linens&s=review-rank",
}

FABLEROOM_COLLECTIONS = {
    "Coffee Tables": "coffee-tables",
    "Dining Chairs": "dining-chairs",
    "Rugs": "all-hand-woven-rugs-collection",
    "Side Tables": "bedside-tables",
    "Bedsheets & Linens": "bedding",
    "Seating": "accent-chairs",
}

pw = sync_playwright().start()

# === WAYFAIR ===
print("=== WAYFAIR UK ===")
cur.execute("SELECT id FROM platforms WHERE name = 'wayfair_uk'")
wf_pid = cur.fetchone()[0]
cur.execute("INSERT INTO scrape_runs (platform_id, status) VALUES (%s, 'running') RETURNING id", (wf_pid,))
wf_run = cur.fetchone()[0]
wf_total = 0

wf_ctx = pw.chromium.launch_persistent_context(
    PROFILE_DIR, headless=False,
    viewport={"width": 1920, "height": 1080}, locale="en-GB",
    args=["--disable-blink-features=AutomationControlled"],
)

for cat_name, cat_path in WAYFAIR_CATEGORIES.items():
    print(f"  [{cat_name}]")
    try:
        page = wf_ctx.new_page()
        page.goto(f"https://www.wayfair.co.uk{cat_path}", timeout=30000, wait_until="domcontentloaded")
        page.wait_for_timeout(5000)
        for y in [1000, 2000, 3000, 4000]:
            try:
                page.evaluate(f"window.scrollTo(0, {y})")
                page.wait_for_timeout(1000)
            except:
                break
        products = page.evaluate(r"""(topN) => {
            const cards = document.querySelectorAll('[data-test-id="ListingCard"]');
            const results = [];
            cards.forEach(card => {
                if (results.length >= topN) return;
                const nameEl = card.querySelector('[data-test-id="ListingCard-ListingCardName-Text"]');
                const name = nameEl ? nameEl.textContent.trim() : '';
                const priceEl = card.querySelector('[data-test-id="PriceDisplay"]');
                const priceText = priceEl ? priceEl.textContent.trim() : '';
                const priceMatch = priceText.match(/£([\d,]+\.?\d*)/);
                const price = priceMatch ? parseFloat(priceMatch[1].replace(',', '')) : null;
                const linkEl = card.querySelector('a[href*=".html"]');
                const url = linkEl ? linkEl.href : '';
                const skuMatch = url.match(/-([a-zA-Z0-9]+)\.html/);
                const sku = skuMatch ? skuMatch[1] : '';
                const imgs = card.querySelectorAll('img[src*="wfcdn"]');
                let bestImg = '';
                imgs.forEach(img => { const s = img.src||''; if (!s.includes('resize-h36') && !s.includes('default_name') && s.includes('wfcdn')) bestImg = s; });
                if (!bestImg && imgs.length) bestImg = imgs[0].src || '';
                const text = card.textContent || '';
                const ratingMatch = text.match(/([\d.]+)\s*out of/);
                const reviewMatch = text.match(/\(([\d,]+)\)/);
                const brandEl = card.querySelector('[data-hb-id="ProductBrand"]');
                if (name && price) {
                    results.push({
                        product_id: sku || 'WF' + results.length,
                        name, price, url, image_url: bestImg, image_count: imgs.length,
                        rating: ratingMatch ? parseFloat(ratingMatch[1]) : 0,
                        reviews: reviewMatch ? parseInt(reviewMatch[1].replace(',','')) : 0,
                        brand: brandEl ? brandEl.textContent.trim() : '',
                        rank: results.length + 1,
                    });
                }
            });
            return results;
        }""", 20)
        saved = save_products(cur, products, "wayfair_uk", cat_name, wf_run)
        wf_total += saved
        print(f"    => {saved} products")
        page.close()
        time.sleep(2)
    except Exception as e:
        print(f"    ERROR: {e}")
        try: page.close()
        except: pass

wf_ctx.close()
cur.execute("UPDATE scrape_runs SET status='success', products_found=%s, categories_scraped=%s, completed_at=NOW() WHERE id=%s", (wf_total, 6, wf_run))
print(f"  Total: {wf_total}")

# === AMAZON ===
print("\n=== AMAZON UK ===")
cur.execute("SELECT id FROM platforms WHERE name = 'amazon_uk'")
amz_pid = cur.fetchone()[0]
cur.execute("INSERT INTO scrape_runs (platform_id, status) VALUES (%s, 'running') RETURNING id", (amz_pid,))
amz_run = cur.fetchone()[0]
amz_total = 0

amz_ctx = pw.chromium.launch_persistent_context(
    AMZ_PROFILE, headless=False,
    viewport={"width": 1920, "height": 1080}, locale="en-GB",
    args=["--disable-blink-features=AutomationControlled", "--disable-dev-shm-usage", "--no-sandbox"],
)

for cat_name, cat_path in AMAZON_CATEGORIES.items():
    print(f"  [{cat_name}]")
    try:
        amz_page = amz_ctx.new_page()
        amz_page.goto(f"https://www.amazon.co.uk{cat_path}", timeout=30000, wait_until="domcontentloaded")
        amz_page.wait_for_timeout(5000)
        try:
            accept = amz_page.query_selector("#sp-cc-accept")
            if accept: accept.click(); amz_page.wait_for_timeout(2000)
        except: pass
        products = amz_page.evaluate(r"""(topN) => {
            const cards = document.querySelectorAll('div[data-component-type="s-search-result"]');
            const results = [];
            cards.forEach(card => {
                if (results.length >= topN) return;
                const asin = card.getAttribute('data-asin') || '';
                if (!asin) return;
                const h2 = card.querySelector('h2');
                const name = h2 ? h2.textContent.trim() : '';
                const priceEl = card.querySelector('.a-price .a-offscreen');
                const priceText = priceEl ? priceEl.textContent : '';
                const priceMatch = priceText.match(/([\d,]+\.?\d*)/);
                const price = priceMatch ? parseFloat(priceMatch[1].replace(',','')) : null;
                const ratingEl = card.querySelector('span.a-icon-alt');
                const ratingText = ratingEl ? ratingEl.textContent : '';
                const ratingMatch = ratingText.match(/([\d.]+)/);
                const rating = ratingMatch ? parseFloat(ratingMatch[1]) : 0;
                const reviewEl = card.querySelector('span.a-size-base.s-underline-text');
                const reviews = reviewEl ? parseInt(reviewEl.textContent.replace(/[^0-9]/g,'') || '0') : 0;
                const imgEl = card.querySelector('img.s-image');
                const imgUrl = imgEl ? imgEl.src : '';
                const brandEl = card.querySelector('span.a-size-base-plus');
                const brand = brandEl ? brandEl.textContent.trim() : '';
                const primeEl = card.querySelector('.s-prime, i.a-icon-prime');
                if (name && price) {
                    results.push({
                        product_id: asin, name: name.substring(0, 200), price,
                        url: 'https://www.amazon.co.uk/dp/' + asin,
                        image_url: imgUrl, image_count: 1,
                        rating, reviews, brand,
                        rank: results.length + 1,
                        delivery: primeEl ? 'Prime' : '',
                    });
                }
            });
            return results;
        }""", 20)
        saved = save_products(cur, products, "amazon_uk", cat_name, amz_run)
        amz_total += saved
        print(f"    => {saved} products")
        amz_page.close()
        time.sleep(3)
    except Exception as e:
        print(f"    ERROR: {e}")
        try: amz_page.close()
        except: pass

amz_ctx.close()
cur.execute("UPDATE scrape_runs SET status='success', products_found=%s, categories_scraped=%s, completed_at=NOW() WHERE id=%s", (amz_total, 6, amz_run))
print(f"  Total: {amz_total}")

# === FABLEROOM ===
print("\n=== FABLEROOM ===")
cur.execute("SELECT id FROM platforms WHERE name = 'fableroom'")
fb_row = cur.fetchone()
if not fb_row:
    print("  Fableroom platform not found — skipping")
    fb_total = 0
else:
    fb_pid = fb_row[0]
    cur.execute("INSERT INTO scrape_runs (platform_id, status) VALUES (%s, 'running') RETURNING id", (fb_pid,))
    fb_run = cur.fetchone()[0]
    fb_total = 0

    headers = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"}
    for cat_name, collection in FABLEROOM_COLLECTIONS.items():
        print(f"  [{cat_name}]")
        try:
            all_prods = []
            pg = 1
            while len(all_prods) < 20:
                r = requests.get(f"https://fableroom.com/collections/{collection}/products.json?sort_by=best-selling&limit=20&page={pg}", headers=headers, timeout=10)
                prods = r.json().get("products", [])
                if not prods: break
                all_prods.extend(prods)
                pg += 1
                time.sleep(0.5)

            # Scrape delivery badges from HTML
            delivery_map = {}
            try:
                html_r = requests.get(f"https://fableroom.com/collections/{collection}?sort_by=best-selling", headers=headers, timeout=10)
                soup = BeautifulSoup(html_r.text, "lxml")
                cards = soup.select(".card--product")
                for card in cards:
                    link = card.select_one("a[href*='/products/']")
                    badge_el = card.select_one(".metafield_location_availablity")
                    if link and badge_el:
                        href = link.get("href", "")
                        handle = href.split("/products/")[-1].split("?")[0] if "/products/" in href else ""
                        badge = badge_el.get_text(strip=True)
                        if handle:
                            if "Ready to Ship" in badge:
                                delivery_map[handle] = "Ready to Ship"
                            elif "Pre Order" in badge:
                                delivery_map[handle] = "Pre-Order"
                            else:
                                delivery_map[handle] = "Standard"
            except:
                pass

            saved = 0
            for rank, p in enumerate(all_prods[:20], 1):
                handle = p["handle"]
                price = float(p["variants"][0]["price"]) if p["variants"] else 0
                images = len(p.get("images", []))
                image_url = p["images"][0]["src"] if p["images"] else ""
                delivery = delivery_map.get(handle, "Standard")
                available = any(v.get("available", False) for v in p.get("variants", []))
                style = classify_style(p["title"])
                cur.execute("""
                    INSERT INTO products (product_id, platform_id, name, brand_name, product_url, image_url_primary)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    ON CONFLICT (product_id, platform_id)
                    DO UPDATE SET name = EXCLUDED.name, product_url = EXCLUDED.product_url, image_url_primary = EXCLUDED.image_url_primary
                    RETURNING id
                """, (handle, fb_pid, p["title"][:500], "FABLEROOM", f"https://fableroom.com/products/{handle}", image_url[:1000]))
                product_fk = cur.fetchone()[0]
                cur.execute("""
                    INSERT INTO product_snapshots (product_id_fk, category_id, scrape_run_id, rank_current, price_current, price_tier,
                        review_count, review_rating, image_count, image_urls, sponsored_flag, delivery_badge, oos_flag, style_tag, style_confidence, scrape_timestamp)
                    VALUES (%s, (SELECT id FROM categories WHERE platform_id = %s AND category_l2 = %s LIMIT 1),
                        %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """, (product_fk, fb_pid, cat_name, fb_run, rank, price, classify_tier(price),
                      0, 0, images, json.dumps([image_url]), False, delivery, not available, style, 0.65, datetime.now(timezone.utc)))
                saved += 1
            fb_total += saved
            print(f"    => {saved} products")
        except Exception as e:
            print(f"    ERROR: {e}")

    cur.execute("UPDATE scrape_runs SET status='success', products_found=%s, categories_scraped=%s, completed_at=NOW() WHERE id=%s", (fb_total, len(FABLEROOM_COLLECTIONS), fb_run))
    print(f"  Total: {fb_total}")

# Classify any remaining unclassified snapshots
print("\nClassifying unclassified products...")
cur.execute("SELECT DISTINCT ps.product_id_fk, p.name FROM product_snapshots ps JOIN products p ON ps.product_id_fk = p.id WHERE ps.style_tag IS NULL")
unclassified = cur.fetchall()
for pid, name in unclassified:
    style = classify_style(name)
    cur.execute("UPDATE product_snapshots SET style_tag = %s, style_confidence = 0.65 WHERE product_id_fk = %s AND style_tag IS NULL", (style, pid))
print(f"  Classified {len(unclassified)} products")

# Extract brands for products missing them
print("Extracting missing brands...")
cur.execute("SELECT id, name, product_url FROM products WHERE (brand_name = '' OR brand_name IS NULL) AND platform_id = (SELECT id FROM platforms WHERE name = 'amazon_uk')")
for pid, name, url in cur.fetchall():
    brand = extract_brand_from_name(name)
    if brand:
        cur.execute("UPDATE products SET brand_name = %s WHERE id = %s", (brand, pid))

cur.execute("""
    SELECT id, product_url FROM products
    WHERE (brand_name = '' OR brand_name IS NULL)
    AND platform_id = (SELECT id FROM platforms WHERE name = 'wayfair_uk')
""")
wayfair_brands = {
    'blue elephant': 'Blue Elephant', 'hykkon': 'Hykkon', '17 stories': '17 Stories',
    'zipcode design': 'Zipcode Design', 'wade logan': 'Wade Logan', 'hashtag home': 'Hashtag Home',
    'ivy bronx': 'Ivy Bronx', 'corrigan studio': 'Corrigan Studio', 'ebern designs': 'Ebern Designs',
    'mercury row': 'Mercury Row', 'andover mills': 'Andover Mills', 'three posts': 'Three Posts',
    'george oliver': 'George Oliver', 'latitude run': 'Latitude Run', 'wrought studio': 'Wrought Studio',
    'trent austin design': 'Trent Austin Design', 'foundstone': 'Foundstone', 'mistana': 'Mistana',
    'bloomsbury market': 'Bloomsbury Market', 'metro lane': 'Metro Lane', 'canora grey': 'Canora Grey',
    'fairmont park': 'Fairmont Park', 'marlow home': 'Marlow Home', 'inbox zero': 'Inbox Zero',
}
for pid, url in cur.fetchall():
    if not url:
        continue
    match = re.search(r'/pdp/([a-z0-9-]+)-[a-z0-9]+\.html', url, re.I)
    if match:
        slug = match.group(1).lower()
        found = None
        for key, val in wayfair_brands.items():
            if slug.startswith(key.replace(' ', '-')):
                found = val
                break
        if not found and len(slug.split('-')) >= 3:
            found = ' '.join(slug.split('-')[:2]).title()
        if found:
            cur.execute("UPDATE products SET brand_name = %s WHERE id = %s", (found, pid))
print("  Done")

# Set Amazon product URLs if missing
cur.execute("""
    UPDATE products SET product_url = 'https://www.amazon.co.uk/dp/' || product_id
    WHERE platform_id = (SELECT id FROM platforms WHERE name = 'amazon_uk')
    AND (product_url = '' OR product_url IS NULL)
""")

# Refresh all materialized views
print("\nRefreshing views...")
for v in ["mv_rank_delta", "mv_review_velocity", "mv_rank_30d_avg", "mv_white_space"]:
    cur.execute(f"REFRESH MATERIALIZED VIEW {v}")
    print(f"  {v} ✓")

pw.stop()
cur.close()
conn.close()
print(f"\nDONE — Wayfair: {wf_total}, Amazon: {amz_total}, Fableroom: {fb_total}")
PYEOF

echo "Sync completed at $(date)"
