#!/bin/bash
set -euo pipefail

# ---------------------------------------------------------------------------
# deploy.sh - Build and deploy Product Intelligence to K3s
# ---------------------------------------------------------------------------

readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_DIR="$(dirname "${SCRIPT_DIR}")"
readonly K8S_DIR="${PROJECT_DIR}/k8s"
readonly NAMESPACE="product-intel"

KUBECTL="sudo k3s kubectl"

log() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*"
}

error() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] ERROR: $*" >&2
    exit 1
}

# ---------------------------------------------------------------------------
# Pre-flight checks
# ---------------------------------------------------------------------------
preflight() {
    log "Running pre-flight checks..."

    if ! command -v k3s &>/dev/null; then
        error "K3s is not installed. Run scripts/setup-k3s.sh first."
    fi

    if ! sudo k3s kubectl get nodes &>/dev/null; then
        error "Cannot reach K3s cluster. Is the service running?"
    fi

    if [ ! -f "${K8S_DIR}/secrets.yml" ]; then
        error "secrets.yml not found. Copy secrets.yml.example to secrets.yml and fill in values:\n  cp ${K8S_DIR}/secrets.yml.example ${K8S_DIR}/secrets.yml"
    fi

    log "Pre-flight checks passed"
}

# ---------------------------------------------------------------------------
# Build Docker images
# ---------------------------------------------------------------------------
detect_container_runtime() {
    if command -v podman &>/dev/null; then
        CONTAINER_RT="podman"
    elif command -v docker &>/dev/null; then
        CONTAINER_RT="docker"
    else
        error "Neither podman nor docker found. Install one first."
    fi
    log "Using container runtime: ${CONTAINER_RT}"
}

build_images() {
    log "Building container images..."

    log "Building scraper image..."
    ${CONTAINER_RT} build -t product-intel-scraper:latest "${PROJECT_DIR}/scraper"

    log "Building dashboard image..."
    ${CONTAINER_RT} build -t product-intel-dashboard:latest "${PROJECT_DIR}/dashboard"

    log "Container images built successfully"
}

# ---------------------------------------------------------------------------
# Import images into K3s containerd
# ---------------------------------------------------------------------------
import_images() {
    log "Exporting and importing images into K3s..."

    local tmp_dir
    tmp_dir="$(mktemp -d)"

    ${CONTAINER_RT} save product-intel-scraper:latest -o "${tmp_dir}/scraper.tar"
    sudo k3s ctr images import "${tmp_dir}/scraper.tar"
    log "Imported product-intel-scraper:latest"

    ${CONTAINER_RT} save product-intel-dashboard:latest -o "${tmp_dir}/dashboard.tar"
    sudo k3s ctr images import "${tmp_dir}/dashboard.tar"
    log "Imported product-intel-dashboard:latest"

    rm -rf "${tmp_dir}"
    log "Image import complete"
}

# ---------------------------------------------------------------------------
# Apply K8s manifests in dependency order
# ---------------------------------------------------------------------------
apply_manifests() {
    log "Applying Kubernetes manifests..."

    # 1. Namespace
    log "  -> namespace"
    ${KUBECTL} apply -f "${K8S_DIR}/namespace.yml"

    # 2. Secrets
    log "  -> secrets"
    ${KUBECTL} apply -f "${K8S_DIR}/secrets.yml"

    # 3. Postgres PVC
    log "  -> postgres PVC"
    ${KUBECTL} apply -f "${K8S_DIR}/postgres/pvc.yml"

    # 4. Postgres ConfigMap
    log "  -> postgres configmap (init.sql)"
    ${KUBECTL} apply -f "${K8S_DIR}/postgres/configmap.yml"

    # 5. Postgres Deployment + Service
    log "  -> postgres deployment"
    ${KUBECTL} apply -f "${K8S_DIR}/postgres/deployment.yml"
    log "  -> postgres service"
    ${KUBECTL} apply -f "${K8S_DIR}/postgres/service.yml"

    # 6. Wait for Postgres to be ready
    log "  -> waiting for postgres pod..."
    ${KUBECTL} wait --namespace "${NAMESPACE}" \
        --for=condition=ready pod \
        --selector=app.kubernetes.io/name=postgres \
        --timeout=120s
    log "  -> postgres is ready"

    # 7. Scraper ConfigMap + CronJobs
    log "  -> scraper configmap"
    ${KUBECTL} apply -f "${K8S_DIR}/scraper/configmap.yml"
    log "  -> scraper daily cronjob"
    ${KUBECTL} apply -f "${K8S_DIR}/scraper/cronjob.yml"
    log "  -> scraper OOS check cronjob"
    ${KUBECTL} apply -f "${K8S_DIR}/scraper/cronjob-oos.yml"

    # 8. Dashboard Deployment + Service + Ingress
    log "  -> dashboard deployment"
    ${KUBECTL} apply -f "${K8S_DIR}/dashboard/deployment.yml"
    log "  -> dashboard service"
    ${KUBECTL} apply -f "${K8S_DIR}/dashboard/service.yml"
    log "  -> dashboard ingress"
    ${KUBECTL} apply -f "${K8S_DIR}/dashboard/ingress.yml"

    # 9. Backup CronJob
    log "  -> backup cronjob"
    ${KUBECTL} apply -f "${K8S_DIR}/backup/cronjob.yml"

    log "All manifests applied"
}

# ---------------------------------------------------------------------------
# Wait for all pods to be ready
# ---------------------------------------------------------------------------
wait_for_pods() {
    log "Waiting for all pods in ${NAMESPACE} to be ready..."

    local retries=0
    local max_retries=60
    while true; do
        local not_ready
        not_ready=$(${KUBECTL} get pods -n "${NAMESPACE}" --no-headers 2>/dev/null \
            | grep -v 'Completed' \
            | grep -cv '1/1\|2/2\|Running' || true)

        if [ "${not_ready}" -eq 0 ] 2>/dev/null; then
            break
        fi

        retries=$((retries + 1))
        if [ "${retries}" -ge "${max_retries}" ]; then
            log "WARN: Some pods may not be ready yet. Check: kubectl get pods -n ${NAMESPACE}"
            break
        fi
        sleep 3
    done

    log "Pod status:"
    ${KUBECTL} get pods -n "${NAMESPACE}" -o wide
}

# ---------------------------------------------------------------------------
# Print deployment summary
# ---------------------------------------------------------------------------
print_summary() {
    local node_ip
    node_ip=$(${KUBECTL} get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}' 2>/dev/null || echo "<node-ip>")

    echo ""
    echo "==========================================="
    echo "  Product Intelligence - Deployment Summary"
    echo "==========================================="
    echo ""
    echo "--- Pods ---"
    ${KUBECTL} get pods -n "${NAMESPACE}"
    echo ""
    echo "--- Services ---"
    ${KUBECTL} get svc -n "${NAMESPACE}"
    echo ""
    echo "--- CronJobs ---"
    ${KUBECTL} get cronjobs -n "${NAMESPACE}"
    echo ""
    echo "--- Ingress ---"
    ${KUBECTL} get ingress -n "${NAMESPACE}"
    echo ""
    echo "Dashboard URL:  http://${node_ip}"
    echo ""
    echo "Useful commands:"
    echo "  kubectl get pods -n ${NAMESPACE}"
    echo "  kubectl logs -n ${NAMESPACE} -l app.kubernetes.io/name=dashboard"
    echo "  kubectl create job --from=cronjob/scraper-daily manual-scrape -n ${NAMESPACE}"
    echo ""
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
main() {
    log "Starting Product Intelligence deployment"
    echo ""

    preflight
    detect_container_runtime
    build_images
    import_images
    apply_manifests
    wait_for_pods
    print_summary

    log "Deployment complete"
}

main "$@"
