#!/bin/bash
set -euo pipefail

# Export the current database to data-dump.sql.gz
# Include this file when transferring to another machine

cd "$(dirname "$0")"

echo "Exporting database..."
podman compose exec -T postgres pg_dump -U scraper product_intel --no-owner --no-privileges | gzip > data-dump.sql.gz

SIZE=$(ls -lh data-dump.sql.gz | awk '{print $5}')
PRODUCTS=$(podman compose exec -T postgres psql -U scraper -d product_intel -t -c "SELECT COUNT(*) FROM products" 2>/dev/null | tr -d ' ')
SNAPSHOTS=$(podman compose exec -T postgres psql -U scraper -d product_intel -t -c "SELECT COUNT(*) FROM product_snapshots" 2>/dev/null | tr -d ' ')

echo ""
echo "Exported to data-dump.sql.gz ($SIZE)"
echo "  Products:  $PRODUCTS"
echo "  Snapshots: $SNAPSHOTS"
echo ""
echo "To transfer: copy the entire product-intelligence/ folder"
echo "The setup.sh script will auto-restore this dump on the new machine"
