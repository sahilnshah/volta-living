#!/bin/bash
set -euo pipefail

# ---------------------------------------------------------------------------
# backup.sh - Backup Product Intelligence Postgres to Backblaze B2
# ---------------------------------------------------------------------------

readonly NAMESPACE="product-intel"
readonly TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
readonly DUMP_FILE="/tmp/product_intel_${TIMESTAMP}.sql"
readonly GZ_FILE="${DUMP_FILE}.gz"
readonly B2_PREFIX="backups"
readonly RETENTION_DAYS=7

KUBECTL="sudo k3s kubectl"

# Required env vars for B2
: "${B2_BUCKET_NAME:?Set B2_BUCKET_NAME env var}"
: "${B2_APPLICATION_KEY_ID:?Set B2_APPLICATION_KEY_ID env var}"
: "${B2_APPLICATION_KEY:?Set B2_APPLICATION_KEY env var}"

# Optional: Telegram notifications
TELEGRAM_BOT_TOKEN="${TELEGRAM_BOT_TOKEN:-}"
TELEGRAM_CHAT_ID="${TELEGRAM_CHAT_ID:-}"

log() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*"
}

error() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] ERROR: $*" >&2
}

# ---------------------------------------------------------------------------
# Telegram notification
# ---------------------------------------------------------------------------
send_telegram() {
    local message="$1"
    if [ -n "${TELEGRAM_BOT_TOKEN}" ] && [ -n "${TELEGRAM_CHAT_ID}" ]; then
        curl -s -X POST \
            "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
            -d "chat_id=${TELEGRAM_CHAT_ID}" \
            -d "text=${message}" \
            -d "parse_mode=Markdown" \
            >/dev/null 2>&1 || log "WARN: Failed to send Telegram notification"
    fi
}

# ---------------------------------------------------------------------------
# Cleanup on exit
# ---------------------------------------------------------------------------
cleanup() {
    rm -f "${DUMP_FILE}" "${GZ_FILE}"
}
trap cleanup EXIT

# ---------------------------------------------------------------------------
# 1. Get postgres pod name
# ---------------------------------------------------------------------------
get_postgres_pod() {
    local pod
    pod=$(${KUBECTL} get pods -n "${NAMESPACE}" \
        -l app.kubernetes.io/name=postgres \
        -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

    if [ -z "${pod}" ]; then
        error "No postgres pod found in namespace ${NAMESPACE}"
        send_telegram "Backup FAILED: No postgres pod found"
        exit 1
    fi

    echo "${pod}"
}

# ---------------------------------------------------------------------------
# 2. Run pg_dump inside postgres pod
# ---------------------------------------------------------------------------
run_pg_dump() {
    local pod="$1"
    log "Running pg_dump in pod ${pod}..."

    ${KUBECTL} exec -n "${NAMESPACE}" "${pod}" -- \
        pg_dump -U scraper --format=plain --no-owner --no-acl product_intel \
        > "${DUMP_FILE}"

    if [ ! -s "${DUMP_FILE}" ]; then
        error "pg_dump produced an empty file"
        send_telegram "Backup FAILED: pg_dump produced empty output"
        exit 1
    fi

    log "Dump created: $(wc -c < "${DUMP_FILE}") bytes"
}

# ---------------------------------------------------------------------------
# 3. Compress
# ---------------------------------------------------------------------------
compress_dump() {
    log "Compressing dump..."
    gzip -f "${DUMP_FILE}"

    if [ ! -f "${GZ_FILE}" ]; then
        error "Compression failed"
        send_telegram "Backup FAILED: gzip compression failed"
        exit 1
    fi

    local size
    size=$(du -h "${GZ_FILE}" | cut -f1)
    log "Compressed: ${GZ_FILE} (${size})"
}

# ---------------------------------------------------------------------------
# 4. Upload to Backblaze B2
# ---------------------------------------------------------------------------
upload_to_b2() {
    log "Authorizing with Backblaze B2..."
    b2 authorize-account "${B2_APPLICATION_KEY_ID}" "${B2_APPLICATION_KEY}"

    local remote_path="${B2_PREFIX}/product_intel_${TIMESTAMP}.sql.gz"
    log "Uploading to b2://${B2_BUCKET_NAME}/${remote_path}..."
    b2 upload-file "${B2_BUCKET_NAME}" "${GZ_FILE}" "${remote_path}"

    log "Upload complete"
}

# ---------------------------------------------------------------------------
# 5. Delete old backups from B2
# ---------------------------------------------------------------------------
cleanup_old_backups() {
    log "Cleaning up B2 backups older than ${RETENTION_DAYS} days..."

    local cutoff_epoch
    # macOS date vs GNU date
    if date -v-1d +%s &>/dev/null; then
        cutoff_epoch=$(date -u -v-${RETENTION_DAYS}d +%s)
    else
        cutoff_epoch=$(date -u -d "${RETENTION_DAYS} days ago" +%s)
    fi

    local deleted=0
    b2 ls --long "${B2_BUCKET_NAME}" "${B2_PREFIX}/" 2>/dev/null | while IFS= read -r line; do
        local file_name file_id file_date file_epoch

        file_id=$(echo "${line}" | awk '{print $1}')
        file_date=$(echo "${line}" | awk '{print $4}')
        file_name=$(echo "${line}" | awk '{print $6}')

        # Parse the date from the filename instead (more reliable)
        local date_part
        date_part=$(echo "${file_name}" | grep -oE '[0-9]{8}-[0-9]{6}' || echo "")
        if [ -z "${date_part}" ]; then
            continue
        fi

        local year="${date_part:0:4}"
        local month="${date_part:4:2}"
        local day="${date_part:6:2}"

        if date -v-1d +%s &>/dev/null; then
            file_epoch=$(date -u -j -f "%Y%m%d" "${year}${month}${day}" +%s 2>/dev/null || echo "0")
        else
            file_epoch=$(date -u -d "${year}-${month}-${day}" +%s 2>/dev/null || echo "0")
        fi

        if [ "${file_epoch}" -gt 0 ] && [ "${file_epoch}" -lt "${cutoff_epoch}" ]; then
            log "Deleting old backup: ${file_name}"
            b2 delete-file-version "${file_name}" "${file_id}" || true
            deleted=$((deleted + 1))
        fi
    done

    log "Cleanup complete (deleted ${deleted:-0} old backups)"
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
main() {
    log "Starting backup for Product Intelligence"

    local pod
    pod=$(get_postgres_pod)

    run_pg_dump "${pod}"
    compress_dump
    upload_to_b2
    cleanup_old_backups

    local size
    size=$(du -h "${GZ_FILE}" 2>/dev/null | cut -f1 || echo "unknown")

    log "Backup complete: product_intel_${TIMESTAMP}.sql.gz (${size})"
    send_telegram "Product Intel Backup OK
Size: ${size}
File: product_intel_${TIMESTAMP}.sql.gz
Time: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
}

main "$@"
