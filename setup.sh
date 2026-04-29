#!/bin/bash
set -euo pipefail

# ============================================================================
# Volta Living — One-Click Setup Script
# Installs everything on a fresh Mac and gets the dashboard running.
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
    if [[ -f /opt/homebrew/bin/brew ]]; then
        eval "$(/opt/homebrew/bin/brew shellenv)"
    else
        warn "Homebrew not found. Installing..."
        /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
        if [[ -f /opt/homebrew/bin/brew ]]; then
            eval "$(/opt/homebrew/bin/brew shellenv)"
            echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile 2>/dev/null || true
        fi
    fi
    log "Homebrew installed"
else
    log "Homebrew found"
fi

# Make sure brew is in PATH for the rest of the script
eval "$(/opt/homebrew/bin/brew shellenv)" 2>/dev/null || true

# ─── Step 2: Podman + docker-compose ───
info "Checking Podman..."
if ! command -v podman &>/dev/null; then
    warn "Podman not found. Installing..."
    brew install podman
    log "Podman installed"
else
    log "Podman found ($(podman --version))"
fi

info "Checking docker-compose..."
if ! command -v docker-compose &>/dev/null; then
    warn "docker-compose not found. Installing..."
    brew install docker-compose
    log "docker-compose installed"
else
    log "docker-compose found"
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
    # Check if it's installed but not linked
    NODE_PATH=$(find /opt/homebrew/Cellar/node@20 -name "node" -type f 2>/dev/null | head -1)
    if [[ -n "$NODE_PATH" ]]; then
        NODE_BIN=$(dirname "$NODE_PATH")
        export PATH="$NODE_BIN:$PATH"
        echo "export PATH=\"$NODE_BIN:\$PATH\"" >> ~/.zshrc 2>/dev/null || true
        log "Node.js found at $NODE_BIN (added to PATH)"
    else
        warn "Node.js not found. Installing..."
        brew install node@20
        # node@20 is keg-only, add to PATH
        NODE_PATH=$(find /opt/homebrew/Cellar/node@20 -name "node" -type f 2>/dev/null | head -1)
        if [[ -n "$NODE_PATH" ]]; then
            NODE_BIN=$(dirname "$NODE_PATH")
            export PATH="$NODE_BIN:$PATH"
            echo "export PATH=\"$NODE_BIN:\$PATH\"" >> ~/.zshrc 2>/dev/null || true
        fi
        log "Node.js installed"
    fi
else
    log "Node.js found ($(node --version))"
fi

# Verify node and npm are available
if ! command -v node &>/dev/null || ! command -v npm &>/dev/null; then
    fail "Node.js or npm not found in PATH. Run: export PATH=\"/opt/homebrew/Cellar/node@20/\$(ls /opt/homebrew/Cellar/node@20/)/bin:\$PATH\""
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

# ─── Step 7: SSL fix for npm (corporate networks) ───
npm config set strict-ssl false 2>/dev/null || true

# ─── Step 8: Start PostgreSQL ───
info "Starting PostgreSQL via Podman..."
cd "$PROJECT_DIR"

# Create .env with correct password
cat > .env << 'ENVFILE'
DB_HOST=localhost
DB_PORT=5432
DB_NAME=product_intel
DB_USER=scraper
DB_PASSWORD=pr0duct-1ntel-2026
ENVFILE
log "Created .env with database credentials"

# Start Postgres
podman compose up -d postgres 2>&1 | tail -3
sleep 5

# Wait for Postgres to be healthy
info "Waiting for PostgreSQL to be ready..."
for i in $(seq 1 30); do
    if podman compose exec -T postgres pg_isready -U scraper 2>/dev/null | grep -q "accepting"; then
        log "PostgreSQL is ready"
        break
    fi
    if [[ $i -eq 30 ]]; then
        fail "PostgreSQL failed to start after 30 seconds"
    fi
    sleep 1
done

# ─── Step 8.5: Seed Fableroom + pg_trgm if missing ───
info "Ensuring all platforms are seeded..."
podman compose exec -T postgres psql -U scraper -d product_intel -c "
INSERT INTO platforms (name, priority, scrape_cadence_hours, base_url, is_active)
VALUES ('fableroom', 5, 48, 'https://fableroom.com', TRUE)
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (platform_id, category_l1, category_l2, url_path, is_active)
SELECT p.id, v.l1, v.l2, v.url_path, TRUE
FROM platforms p,
(VALUES
    ('Furniture', 'Coffee Tables', '/collections/coffee-tables'),
    ('Furniture', 'Dining Chairs', '/collections/dining-chairs'),
    ('Home Decor', 'Rugs', '/collections/all-hand-woven-rugs-collection'),
    ('Furniture', 'Side Tables', '/collections/bedside-tables'),
    ('Bedroom', 'Bedsheets & Linens', '/collections/bedding'),
    ('Furniture', 'Seating', '/collections/accent-chairs')
) AS v(l1, l2, url_path)
WHERE p.name = 'fableroom'
ON CONFLICT (platform_id, category_l2) DO NOTHING;

CREATE EXTENSION IF NOT EXISTS pg_trgm;
" 2>/dev/null
log "All platforms and extensions ready"

# ─── Step 8.6: Restore data dump if available ───
if [[ -f "$PROJECT_DIR/data-dump.sql.gz" ]]; then
    info "Found data dump — restoring existing product data..."
    gunzip -c "$PROJECT_DIR/data-dump.sql.gz" | podman compose exec -T postgres psql -U scraper -d product_intel --quiet 2>/dev/null
    log "Data restored"
fi

# ─── Step 9: Install dashboard dependencies ───
info "Installing dashboard dependencies..."
cd "$PROJECT_DIR/dashboard"

npm install 2>&1 | tail -3
log "npm packages installed"

# Create .env.local for dashboard
cat > .env.local << ENVLOCAL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=product_intel
DB_USER=scraper
DB_PASSWORD=pr0duct-1ntel-2026
SYNC_SCRIPT_PATH=${PROJECT_DIR}/sync.sh
ENVLOCAL
log "Dashboard .env.local configured"

# ─── Step 10: Build dashboard ───
info "Building dashboard..."
NODE_TLS_REJECT_UNAUTHORIZED=0 npx next build 2>&1 | tail -5
log "Dashboard built"

# ─── Step 11: Initial data sync ───
echo ""
info "Running initial data sync..."
cd "$PROJECT_DIR"
bash sync.sh 2>&1 | tail -10

# Refresh materialized views
podman compose exec -T postgres psql -U scraper -d product_intel -c "
REFRESH MATERIALIZED VIEW mv_rank_delta;
REFRESH MATERIALIZED VIEW mv_review_velocity;
REFRESH MATERIALIZED VIEW mv_rank_30d_avg;
REFRESH MATERIALIZED VIEW mv_white_space;
" 2>/dev/null
log "Data synced and views refreshed"

# ─── Done ───
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         Setup Complete!                  ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════╝${NC}"
echo ""
echo -e "  ${BLUE}Start the dashboard:${NC}"
echo -e "    cd ${PROJECT_DIR}/dashboard && npx next start"
echo ""
echo -e "  ${BLUE}Open in browser:${NC}"
echo -e "    http://localhost:3000"
echo ""
echo -e "  ${BLUE}Sync data:${NC}"
echo -e "    Click 'Sync Now' in the dashboard, or: bash ${PROJECT_DIR}/sync.sh"
echo ""
echo -e "  ${BLUE}Stop everything:${NC}"
echo -e "    cd ${PROJECT_DIR} && podman compose down"
echo ""
