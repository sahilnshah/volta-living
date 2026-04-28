#!/bin/bash
set -euo pipefail

# ============================================================================
# Volta Living — One-Click Setup Script
# Product Intelligence Platform for UK Home Furnishing
#
# This script installs everything needed on a fresh Mac:
#   - Homebrew (if missing)
#   - Podman (for PostgreSQL)
#   - Python 3 + pip packages (for scraping)
#   - Node.js + npm (for dashboard)
#   - Playwright browsers (for Wayfair/Amazon scraping)
#
# Usage: bash setup.sh
# ============================================================================

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

log() { echo -e "${GREEN}[✓]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }
info() { echo -e "${BLUE}[→]${NC} $*"; }
fail() { echo -e "${RED}[✗]${NC} $*"; exit 1; }

echo ""
echo -e "${BLUE}╔══════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║       Volta Living — Setup Script        ║${NC}"
echo -e "${BLUE}║    Product Intelligence Platform         ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════╝${NC}"
echo ""

# ─── Step 1: Homebrew ───
info "Checking Homebrew..."
if ! command -v brew &>/dev/null; then
    warn "Homebrew not found. Installing..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

    # Add brew to PATH for Apple Silicon
    if [[ -f /opt/homebrew/bin/brew ]]; then
        eval "$(/opt/homebrew/bin/brew shellenv)"
        echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
    fi
    log "Homebrew installed"
else
    log "Homebrew found"
fi

# ─── Step 2: Podman ───
info "Checking Podman..."
if ! command -v podman &>/dev/null; then
    warn "Podman not found. Installing..."
    brew install podman
    log "Podman installed"
else
    log "Podman found ($(podman --version))"
fi

# Initialize and start Podman machine if needed
if ! podman machine list 2>/dev/null | grep -q "Currently running"; then
    info "Starting Podman machine..."
    if ! podman machine list 2>/dev/null | grep -q "podman-machine-default"; then
        podman machine init --cpus 4 --memory 4096 --disk-size 50
    fi
    podman machine start
    log "Podman machine running"
else
    log "Podman machine already running"
fi

# ─── Step 3: Python 3 ───
info "Checking Python 3..."
if ! command -v python3 &>/dev/null; then
    warn "Python 3 not found. Installing..."
    brew install python@3.12
    log "Python 3 installed"
else
    log "Python 3 found ($(python3 --version))"
fi

# ─── Step 4: Node.js ───
info "Checking Node.js..."
if ! command -v node &>/dev/null; then
    warn "Node.js not found. Installing..."
    brew install node@20
    log "Node.js installed"
else
    log "Node.js found ($(node --version))"
fi

# ─── Step 5: Python packages ───
info "Installing Python packages..."
pip3 install --break-system-packages \
    requests beautifulsoup4 lxml playwright psycopg2-binary python-dotenv 2>/dev/null \
    || pip3 install --user \
    requests beautifulsoup4 lxml playwright psycopg2-binary python-dotenv 2>/dev/null \
    || warn "Some Python packages may need manual install"
log "Python packages installed"

# ─── Step 6: Playwright browsers ───
info "Installing Playwright browsers..."
playwright install chromium 2>/dev/null || python3 -m playwright install chromium 2>/dev/null
log "Playwright Chromium installed"

# ─── Step 7: Start PostgreSQL ───
info "Starting PostgreSQL via Podman..."
cd "$PROJECT_DIR"

# Create .env if it doesn't exist
if [[ ! -f .env ]]; then
    cp .env.example .env
    log "Created .env from template"
fi

# Start only Postgres
podman compose up -d postgres 2>&1 | tail -3
sleep 5

# Wait for Postgres to be healthy
info "Waiting for PostgreSQL to be ready..."
for i in $(seq 1 30); do
    if podman compose exec postgres pg_isready -U scraper 2>/dev/null | grep -q "accepting"; then
        log "PostgreSQL is ready"
        break
    fi
    if [[ $i -eq 30 ]]; then
        fail "PostgreSQL failed to start after 30 seconds"
    fi
    sleep 1
done

# ─── Step 8: Install dashboard dependencies ───
info "Installing dashboard dependencies..."
cd "$PROJECT_DIR/dashboard"

if [[ ! -d node_modules ]]; then
    npm install 2>&1 | tail -3
    log "npm packages installed"
else
    log "npm packages already installed"
fi

# Create .env.local for dashboard
cat > .env.local << 'ENV'
DB_HOST=localhost
DB_PORT=5432
DB_NAME=product_intel
DB_USER=scraper
DB_PASSWORD=pr0duct-1ntel-2026
SYNC_SCRIPT_PATH=PLACEHOLDER
ENV

# Replace placeholder with actual path
sed -i '' "s|PLACEHOLDER|${PROJECT_DIR}/sync.sh|g" .env.local
log "Dashboard .env.local configured"

# ─── Step 8.5: Restore data dump if available ───
if [[ -f "$PROJECT_DIR/data-dump.sql.gz" ]]; then
    info "Found data dump — restoring existing product data..."
    cd "$PROJECT_DIR"
    gunzip -c data-dump.sql.gz | podman compose exec -T postgres psql -U scraper -d product_intel --quiet 2>/dev/null
    log "Data restored (products, snapshots, history)"
else
    info "No data dump found — starting fresh (first sync will populate data)"
fi

# ─── Step 9: Build dashboard ───
cd "$PROJECT_DIR/dashboard"
info "Building dashboard (this takes ~30 seconds)..."
npm run build 2>&1 | tail -5
log "Dashboard built"

# ─── Step 10: Initial data sync ───
echo ""
info "Running initial data sync (Fableroom only — fast)..."

# Quick Fableroom sync via the Shopify API (no browser needed)
python3 << 'PYEOF'
import requests, json, psycopg2, time
from datetime import datetime, timezone

headers = {"User-Agent": "Mozilla/5.0"}
DB = {"host":"localhost","port":5432,"dbname":"product_intel","user":"scraper","password":"pr0duct-1ntel-2026"}

try:
    conn = psycopg2.connect(**DB)
    conn.autocommit = True
    cur = conn.cursor()

    cur.execute("SELECT id FROM platforms WHERE name = 'fableroom'")
    row = cur.fetchone()
    if not row:
        print("  Skipping — platform not seeded yet")
        cur.close(); conn.close()
        exit(0)

    pid = row[0]
    cur.execute("INSERT INTO scrape_runs (platform_id, status) VALUES (%s, 'running') RETURNING id", (pid,))
    rid = cur.fetchone()[0]

    collections = {"Coffee Tables":"coffee-tables","Dining Chairs":"dining-chairs","Rugs":"all-hand-woven-rugs-collection",
                   "Side Tables":"bedside-tables","Bedsheets & Linens":"bedding","Seating":"accent-chairs"}

    def tier(p):
        if p<100: return "LOW"
        if p<=200: return "MID"
        if p<=300: return "HIGH"
        return "PREMIUM"

    total = 0
    for cat, col in collections.items():
        try:
            r = requests.get(f"https://fableroom.com/collections/{col}/products.json?sort_by=best-selling&limit=20", headers=headers, timeout=10)
            prods = r.json().get("products", [])
            saved = 0
            for i, p in enumerate(prods[:20], 1):
                h = p["handle"]
                pr = float(p["variants"][0]["price"]) if p["variants"] else 0
                im = p["images"][0]["src"] if p["images"] else ""
                cur.execute("INSERT INTO products (product_id,platform_id,name,brand_name,product_url,image_url_primary) VALUES(%s,%s,%s,'FABLEROOM',%s,%s) ON CONFLICT(product_id,platform_id) DO UPDATE SET name=EXCLUDED.name RETURNING id",
                    (h,pid,p["title"][:500],f"https://fableroom.com/products/{h}",im[:1000]))
                fk = cur.fetchone()[0]
                cur.execute("SELECT id FROM categories WHERE platform_id=%s AND category_l2=%s LIMIT 1",(pid,cat))
                cr = cur.fetchone()
                if cr:
                    cur.execute("INSERT INTO product_snapshots(product_id_fk,category_id,scrape_run_id,rank_current,price_current,price_tier,review_count,review_rating,image_count,image_urls,sponsored_flag,delivery_badge,scrape_timestamp) VALUES(%s,%s,%s,%s,%s,%s,0,0,%s,%s,false,'Standard',%s)",
                        (fk,cr[0],rid,i,pr,tier(pr),len(p.get("images",[])),json.dumps([im]),datetime.now(timezone.utc)))
                    saved += 1
            total += saved
            print(f"  {cat}: {saved} products")
            time.sleep(0.5)
        except Exception as e:
            print(f"  {cat}: error — {e}")

    cur.execute("UPDATE scrape_runs SET status='success',products_found=%s,completed_at=NOW() WHERE id=%s",(total,rid))
    for v in ["mv_rank_delta","mv_review_velocity","mv_rank_30d_avg","mv_white_space"]:
        cur.execute(f"REFRESH MATERIALIZED VIEW {v}")
    cur.close(); conn.close()
    print(f"  Total: {total} products synced")
except Exception as e:
    print(f"  Initial sync skipped: {e}")
PYEOF

# ─── Done ───
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         Setup Complete!                  ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════╝${NC}"
echo ""
echo -e "  ${BLUE}Start the dashboard:${NC}"
echo -e "    cd ${PROJECT_DIR}/dashboard && npm start"
echo ""
echo -e "  ${BLUE}Open in browser:${NC}"
echo -e "    http://localhost:3000"
echo ""
echo -e "  ${BLUE}Sync data (click 'Sync Now' in the dashboard, or):${NC}"
echo -e "    bash ${PROJECT_DIR}/sync.sh"
echo ""
echo -e "  ${BLUE}Stop everything:${NC}"
echo -e "    cd ${PROJECT_DIR} && podman compose down"
echo ""
