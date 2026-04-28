# Volta Living — Product Intelligence Platform

A competitive intelligence system for UK home furnishing e-commerce. Tracks best-selling products across Wayfair, Amazon, and Fableroom — monitoring prices, rankings, reviews, stock status, and market gaps.

Built for category managers and sourcing teams who need to know: **what's selling, why it's selling, and where the gaps are**.

![Volta Living Leaderboard](docs/screenshots/leaderboard.png)

---

## Quick Start

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/product-intelligence.git
cd product-intelligence

# Run setup (installs everything: Podman, Python, Node.js, Playwright)
bash setup.sh

# Start the dashboard
cd dashboard && npm start

# Open http://localhost:3000
```

The setup script handles everything on a fresh Mac — Homebrew, Podman, Python, Node.js, Playwright browsers, PostgreSQL, npm packages, and an initial data sync.

---

## What It Does

Volta Living scrapes product data from three UK furnishing platforms every time you hit "Sync Now":

| Platform | Method | Data Captured |
|----------|--------|---------------|
| **Wayfair UK** | Playwright (non-headless, bypasses PerimeterX) | Name, price, rating, reviews, images, rank, delivery |
| **Amazon UK** | Playwright (persistent browser profile) | Name, price, rating, reviews, ASIN, Prime badge, brand |
| **Fableroom** | Shopify JSON API (no browser needed) | Name, price, images, delivery status, category |

Every scrape creates a timestamped snapshot. Over time, this builds historical trend data for rank velocity, price changes, and review momentum.

---

## Dashboard Pages

### 1. Leaderboard

The main view — top-performing products sorted by review velocity (sales proxy).

![Leaderboard](docs/screenshots/leaderboard.png)

**Features:**
- Filter by platform, category, price band, style
- Sort by Velocity, Rank, Reviews, or Price
- Top 10/20/30 toggle
- Product thumbnails with colour-coded prices (green = LOW <£100, blue = MID, amber = HIGH, red = PREMIUM)
- Info tooltips (ℹ️) explain what each metric means
- Click any row to see full product detail
- Export to CSV

**What to look for:** Products with high velocity (green numbers) are gaining reviews fast — they're selling well. High rank + high velocity = market leader. Low rank + high velocity = rising challenger.

---

### 2. Analytics

Five insight charts computed from all 1,000+ products across platforms.

![Analytics](docs/screenshots/analytics.png)

**Charts:**
- **Price × Rating scatter** — Find underpriced high-rated products (top-left quadrant = opportunity)
- **Avg Price by Category & Platform** — Compare pricing strategies: Fableroom is premium, Amazon is budget
- **Images vs Reviews** — Does listing quality (more images) correlate with more sales?
- **Price Tier Distribution** — Which platform skews budget vs premium?
- **Category Competitiveness** — Which categories are most crowded?

---

### 3. Sellers

Brand directory with cross-platform price comparison.

![Sellers](docs/screenshots/sellers.png)

**Features:**
- Searchable list of 130+ brands/sellers across all platforms
- Platform badges (Wayfair, Amazon, Fableroom)
- Stats per brand: product count, avg price, price range, avg rating, total reviews
- **Price Comparison grid** (scroll down): same categories compared across platforms with cheapest highlighted

---

### 4. Compare

Find similar products across platforms and compare prices side-by-side.

![Compare](docs/screenshots/compare.png)

**Features:**
- **Auto-matching**: Uses PostgreSQL fuzzy text matching (`pg_trgm`) to find similar product names across platforms
- **Match score**: 79% = very similar, 40% = loosely related
- **Manual compare**: Search and select any two products to compare all data fields
- **Price difference**: Shows which platform is cheaper and by how much (absolute + percentage)
- **Grid/List toggle**: Card view or compact table view
- Filter by category and match threshold (High >60%, Medium >40%, All >35%)

---

### 5. White Space Analysis

Identifies gaps in the market by mapping style × price tier.

![White Space](docs/screenshots/whitespace.png)

**How to read it:**
- **Red cells (0-2 products)** = Opportunity — almost nobody competing here
- **Amber cells (3-5)** = Thin — room to win with a better product
- **Green cells (6+)** = Crowded — hard to break in
- Click any cell to see which products occupy that slot

**Example insight:** If "Farmhouse/Rustic × HIGH (£200-300)" shows 0 products, that's either an untapped niche or a dead zone. Your category knowledge tells you which.

---

### 6. Fableroom — Ready to Ship

Browse Fableroom's inventory filtered by delivery status.

![Fableroom](docs/screenshots/fableroom.png)

**Features:**
- Filter: Ready to Ship (1-2 weeks) | Pre-Order (5-10 weeks) | Standard (3-5 weeks)
- Category filter
- Grid view (product cards) or List view (compact table)
- 370+ "Ready to Ship" items available
- Click any product to open on fableroom.com

---

### 7. Pivot Table

Excel-style pivot table for slicing data any way you want.

![Pivot Table](docs/screenshots/pivot.png)

**Configurable:**
- **Rows**: Platform, Category, Price Tier, Style, Delivery, Brand
- **Columns**: Same options
- **Values**: Count, Avg Price, Avg Rating, Total Reviews, Avg Images, Avg Rank
- Grand totals on rows and columns
- Blue heat map highlights high-value cells

**Example:** Set Rows=Category, Columns=Platform, Values=Avg Price to instantly see pricing differences across platforms.

---

### 8. Product Detail

Click any product from the leaderboard to see its full profile.

![Product Detail](docs/screenshots/product-detail.png)

**Shows:**
- Product image, name, brand, platform, link to retailer
- Current rank, rating, reviews, price with tier badge
- Delivery status, image count, style classification
- Review velocity (30-day), 30-day average rank
- **Historical charts** (after 2+ syncs): rank trend, price trend, review velocity over time
- Variant siblings from the same brand/category

---

### 9. OOS Alerts

Monitors products going out of stock — entry windows for competitors.

![OOS Alerts](docs/screenshots/oos.png)

**How it works:** After 3+ consecutive scrapes detect a product as out of stock, an alert triggers. This means a top seller's customers are looking for alternatives — act fast.

*Populates after multiple scrape runs detect stock changes.*

---

### 10. Declining Products

Products with worsening rank and declining review velocity.

![Declining](docs/screenshots/declining.png)

**Criteria:** 30-day average rank worsening AND review velocity declining. These are dying products — avoid sourcing into them.

*Requires 7+ days of historical data to detect trends.*

---

### Dark Mode

Toggle between light and dark themes with the moon/sun icon in the header.

![Dark Mode](docs/screenshots/dark-mode.png)

---

## Architecture

```
product-intelligence/
├── dashboard/          # Next.js 14 dashboard (runs on host)
│   ├── src/app/        # 10 pages + API routes
│   ├── src/components/ # UI components
│   └── src/lib/        # DB queries, types
├── scraper/            # Python scraper (Playwright + Requests)
│   └── src/            # Scrapers, notifiers, models
├── k8s/                # Kubernetes manifests (for VPS deployment)
├── scripts/            # Deploy, backup, restore scripts
├── sync.sh             # Full sync script (all 3 platforms)
├── setup.sh            # One-click setup for fresh Mac
└── docker-compose.yml  # PostgreSQL container
```

### Tech Stack

| Layer | Technology |
|-------|-----------|
| **Dashboard** | Next.js 14, Tailwind CSS, Recharts, @tanstack/react-table |
| **Database** | PostgreSQL 16 (runs in Podman) |
| **Scraping** | Playwright (Wayfair/Amazon), Shopify API (Fableroom) |
| **Fonts** | DM Serif Display (headings), DM Sans (body) |
| **Theme** | Light/dark with CSS variables |

### How Scraping Works

| Platform | Challenge | Solution |
|----------|-----------|----------|
| **Wayfair** | PerimeterX bot detection blocks headless browsers | Non-headless Playwright with persistent browser profile. Xvfb on VPS. |
| **Amazon** | Occasional CAPTCHAs on headless | Persistent browser profile, non-headless fallback |
| **Fableroom** | None — Shopify store | Direct JSON API (`/products.json`) |

### Database Schema

- **products**: Product master data (name, brand, URL, image)
- **product_snapshots**: Time-series data (rank, price, reviews per scrape)
- **platforms**: Wayfair, Amazon, Fableroom
- **categories**: 6 core categories × 3 platforms
- **scrape_runs**: Metadata per sync (status, duration, product count)
- **oos_events**: Out-of-stock tracking
- **Materialized views**: `mv_rank_delta`, `mv_review_velocity`, `mv_rank_30d_avg`, `mv_white_space`

---

## Usage

### Daily Workflow

1. Open `http://localhost:3000`
2. Click **Sync Now** to pull fresh data (takes ~3 minutes)
3. Check **Leaderboard** for top performers
4. Check **Analytics** for market insights
5. Check **Compare** for price differences
6. Check **White Space** for sourcing opportunities

### Running a Sync

**From the dashboard:** Click the "Sync Now" button in the header.

**From terminal:** `bash ~/product-intelligence/sync.sh`

### Stopping

```bash
# Stop PostgreSQL
cd ~/product-intelligence && podman compose down

# Stop dashboard (Ctrl+C in the terminal running npm start)
```

### Starting Again

```bash
cd ~/product-intelligence && podman compose up -d postgres
cd dashboard && npm start
```

---

## Deployment (Optional)

For always-on operation, deploy to a Hetzner VPS (€3.79/mo):

1. Run `scripts/setup-k3s.sh` on the VPS
2. Run `scripts/deploy.sh` to deploy all services
3. Scraper runs daily at 06:00 UTC via K8s CronJob
4. Dashboard accessible via the VPS IP

See `k8s/` directory for all Kubernetes manifests.

---

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | `product_intel` |
| `DB_USER` | Database user | `scraper` |
| `DB_PASSWORD` | Database password | (set in .env) |
| `SYNC_SCRIPT_PATH` | Path to sync.sh | auto-detected |

### Optional Notifications

| Service | Variables | Guide |
|---------|-----------|-------|
| Gmail | `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `GMAIL_RECIPIENT` | [Setup guide](docs/setup-google-sheets.md) |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | [Setup guide](docs/setup-telegram.md) |
| Google Sheets | `GOOGLE_SHEETS_CREDS_FILE`, `GOOGLE_SHEETS_SPREADSHEET_ID` | [Setup guide](docs/setup-google-sheets.md) |

---

## Categories Tracked

| Category | Wayfair | Amazon | Fableroom |
|----------|---------|--------|-----------|
| Coffee Tables | ✅ | ✅ | ✅ |
| Dining Chairs | ✅ | ✅ | ✅ |
| Rugs | ✅ | ✅ | ✅ |
| Home Office | ✅ | ✅ | — |
| Side Tables | ✅ | ✅ | ✅ |
| Bedsheets & Linens | ✅ | ✅ | ✅ |
| Seating | — | — | ✅ |

---

## License

Internal use only. Do not distribute.
