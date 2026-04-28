#!/bin/bash
set -euo pipefail

# ---------------------------------------------------------------------------
# restore.sh - Restore Product Intelligence Postgres from Backblaze B2
#
# Usage:
#   ./scripts/restore.sh                    # Restore latest backup
#   ./scripts/restore.sh --list             # List available backups
#   ./scripts/restore.sh <filename>         # Restore specific backup
#   ./scripts/restore.sh /path/to/local.gz  # Restore from local file
# ---------------------------------------------------------------------------

readonly NAMESPACE="product-intel"
readonly B2_PREFIX="backups"

KUBECTL="sudo k3s kubectl"

# Required env vars for B2 (unless restoring from local file)
B2_BUCKET_NAME="${B2_BUCKET_NAME:-}"
B2_APPLICATION_KEY_ID="${B2_APPLICATION_KEY_ID:-}"
B2_APPLICATION_KEY="${B2_APPLICATION_KEY:-}"

log() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*"
}

error() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] ERROR: $*" >&2
    exit 1
}

cleanup() {
    rm -f /tmp/restore_*.sql /tmp/restore_*.sql.gz
}
trap cleanup EXIT

# ---------------------------------------------------------------------------
# List available backups
# ---------------------------------------------------------------------------
list_backups() {
    if [ -z "${B2_BUCKET_NAME}" ]; then
        error "B2_BUCKET_NAME not set"
    fi

    log "Authorizing with B2..."
    b2 authorize-account "${B2_APPLICATION_KEY_ID}" "${B2_APPLICATION_KEY}"

    echo ""
    echo "Available backups in b2://${B2_BUCKET_NAME}/${B2_PREFIX}/:"
    echo "-----------------------------------------------------------"
    b2 ls --long "${B2_BUCKET_NAME}" "${B2_PREFIX}/" 2>/dev/null | while IFS= read -r line; do
        local file_name file_size file_date
        file_name=$(echo "${line}" | awk '{print $6}')
        file_size=$(echo "${line}" | awk '{print $3}')
        file_date=$(echo "${line}" | awk '{print $4, $5}')
        printf "  %-50s  %10s bytes  %s\n" "${file_name}" "${file_size}" "${file_date}"
    done
    echo ""
}

# ---------------------------------------------------------------------------
# Download backup from B2
# ---------------------------------------------------------------------------
download_backup() {
    local target="$1"
    local local_gz="/tmp/restore_$(date +%s).sql.gz"

    if [ -z "${B2_BUCKET_NAME}" ]; then
        error "B2_BUCKET_NAME not set. Set B2_BUCKET_NAME, B2_APPLICATION_KEY_ID, B2_APPLICATION_KEY."
    fi

    log "Authorizing with B2..."
    b2 authorize-account "${B2_APPLICATION_KEY_ID}" "${B2_APPLICATION_KEY}"

    if [ "${target}" = "latest" ]; then
        log "Finding latest backup..."
        local latest
        latest=$(b2 ls "${B2_BUCKET_NAME}" "${B2_PREFIX}/" 2>/dev/null | tail -1)
        if [ -z "${latest}" ]; then
            error "No backups found in b2://${B2_BUCKET_NAME}/${B2_PREFIX}/"
        fi
        target="${latest}"
        log "Latest backup: ${target}"
    fi

    log "Downloading ${target}..."
    b2 download-file-by-name "${B2_BUCKET_NAME}" "${target}" "${local_gz}"

    echo "${local_gz}"
}

# ---------------------------------------------------------------------------
# Get postgres pod
# ---------------------------------------------------------------------------
get_postgres_pod() {
    local pod
    pod=$(${KUBECTL} get pods -n "${NAMESPACE}" \
        -l app.kubernetes.io/name=postgres \
        -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

    if [ -z "${pod}" ]; then
        error "No postgres pod found in namespace ${NAMESPACE}"
    fi

    echo "${pod}"
}

# ---------------------------------------------------------------------------
# Restore database
# ---------------------------------------------------------------------------
restore_database() {
    local gz_file="$1"
    local sql_file="/tmp/restore_$(date +%s).sql"

    if [ ! -f "${gz_file}" ]; then
        error "File not found: ${gz_file}"
    fi

    log "Decompressing ${gz_file}..."
    gunzip -c "${gz_file}" > "${sql_file}"

    if [ ! -s "${sql_file}" ]; then
        error "Decompressed file is empty"
    fi

    local sql_size
    sql_size=$(du -h "${sql_file}" | cut -f1)
    log "SQL dump size: ${sql_size}"

    local pod
    pod=$(get_postgres_pod)
    log "Postgres pod: ${pod}"

    log "Copying dump into pod..."
    ${KUBECTL} cp "${sql_file}" "${NAMESPACE}/${pod}:/tmp/restore.sql"

    log "Restoring database (this will overwrite existing data)..."
    echo ""
    read -rp "Are you sure you want to restore? This will DROP and recreate the database. [y/N]: " confirm
    if [[ "${confirm}" != "y" && "${confirm}" != "Y" ]]; then
        log "Restore cancelled"
        exit 0
    fi

    # Drop and recreate the database, then restore
    ${KUBECTL} exec -n "${NAMESPACE}" "${pod}" -- bash -c '
        set -e
        export PGUSER=scraper

        echo "Terminating existing connections..."
        psql -d postgres -c "
            SELECT pg_terminate_backend(pg_stat_activity.pid)
            FROM pg_stat_activity
            WHERE pg_stat_activity.datname = '\''product_intel'\''
            AND pid <> pg_backend_pid();
        " 2>/dev/null || true

        echo "Dropping and recreating database..."
        psql -d postgres -c "DROP DATABASE IF EXISTS product_intel;"
        psql -d postgres -c "CREATE DATABASE product_intel OWNER scraper;"

        echo "Restoring from dump..."
        psql -d product_intel < /tmp/restore.sql

        echo "Cleaning up..."
        rm -f /tmp/restore.sql
    '

    log "Database restored successfully"
}

# ---------------------------------------------------------------------------
# Refresh materialized views
# ---------------------------------------------------------------------------
refresh_views() {
    local pod
    pod=$(get_postgres_pod)

    log "Refreshing materialized views..."
    ${KUBECTL} exec -n "${NAMESPACE}" "${pod}" -- \
        psql -U scraper -d product_intel -c \
        "REFRESH MATERIALIZED VIEW CONCURRENTLY mv_product_summary;" \
        2>/dev/null || \
    ${KUBECTL} exec -n "${NAMESPACE}" "${pod}" -- \
        psql -U scraper -d product_intel -c \
        "REFRESH MATERIALIZED VIEW mv_product_summary;"

    log "Materialized views refreshed"
}

# ---------------------------------------------------------------------------
# Verify restoration
# ---------------------------------------------------------------------------
verify_restore() {
    local pod
    pod=$(get_postgres_pod)

    echo ""
    echo "==========================================="
    echo "  Restore Verification"
    echo "==========================================="
    echo ""

    log "Row counts:"
    ${KUBECTL} exec -n "${NAMESPACE}" "${pod}" -- \
        psql -U scraper -d product_intel -c "
            SELECT 'products' AS table_name, COUNT(*) AS row_count FROM products
            UNION ALL
            SELECT 'price_history', COUNT(*) FROM price_history
            UNION ALL
            SELECT 'stock_events', COUNT(*) FROM stock_events
            UNION ALL
            SELECT 'scrape_runs', COUNT(*) FROM scrape_runs
            UNION ALL
            SELECT 'notifications', COUNT(*) FROM notifications
            UNION ALL
            SELECT 'mv_product_summary', COUNT(*) FROM mv_product_summary
            ORDER BY table_name;
        "

    echo ""
    log "Latest scrape run:"
    ${KUBECTL} exec -n "${NAMESPACE}" "${pod}" -- \
        psql -U scraper -d product_intel -c "
            SELECT id, started_at, status, products_found
            FROM scrape_runs
            ORDER BY started_at DESC
            LIMIT 3;
        "

    echo ""
    echo "==========================================="
    echo "  Restore complete"
    echo "==========================================="
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
main() {
    local target="${1:-latest}"

    # Handle --list flag
    if [ "${target}" = "--list" ] || [ "${target}" = "-l" ]; then
        list_backups
        exit 0
    fi

    log "Starting restore for Product Intelligence"

    local gz_file

    # Check if target is a local file
    if [ -f "${target}" ]; then
        log "Restoring from local file: ${target}"
        gz_file="${target}"
    else
        # Download from B2
        gz_file=$(download_backup "${target}")
    fi

    restore_database "${gz_file}"
    refresh_views
    verify_restore
}

main "$@"
