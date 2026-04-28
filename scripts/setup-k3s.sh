#!/bin/bash
set -euo pipefail

# ---------------------------------------------------------------------------
# setup-k3s.sh - Install and configure K3s single-node cluster
# Target: Hetzner CX22 (2 vCPU, 4 GB RAM, 40 GB disk)
# ---------------------------------------------------------------------------

readonly NAMESPACE="product-intel"
readonly CERT_MANAGER_VERSION="v1.14.5"

log() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*"
}

error() {
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] ERROR: $*" >&2
    exit 1
}

# ---------------------------------------------------------------------------
# 1. Install K3s
# ---------------------------------------------------------------------------
install_k3s() {
    if command -v k3s &>/dev/null; then
        log "K3s is already installed: $(k3s --version)"
        log "Skipping installation. To reinstall, run: /usr/local/bin/k3s-uninstall.sh"
    else
        log "Installing K3s (single-node)..."
        curl -sfL https://get.k3s.io | sh -

        log "Waiting for K3s service to start..."
        local retries=0
        local max_retries=30
        until systemctl is-active --quiet k3s; do
            retries=$((retries + 1))
            if [ "${retries}" -ge "${max_retries}" ]; then
                error "K3s service did not start within ${max_retries} attempts"
            fi
            sleep 2
        done
        log "K3s service is active"
    fi
}

# ---------------------------------------------------------------------------
# 2. Wait for node to be Ready
# ---------------------------------------------------------------------------
wait_for_node() {
    log "Waiting for K3s node to be Ready..."
    local retries=0
    local max_retries=60
    until sudo k3s kubectl get nodes 2>/dev/null | grep -q ' Ready'; do
        retries=$((retries + 1))
        if [ "${retries}" -ge "${max_retries}" ]; then
            error "Node did not become Ready within ${max_retries} attempts"
        fi
        sleep 2
    done
    log "Node is Ready"
}

# ---------------------------------------------------------------------------
# 3. Configure kubectl for current user
# ---------------------------------------------------------------------------
configure_kubectl() {
    local kubeconfig_dir="${HOME}/.kube"
    local kubeconfig_file="${kubeconfig_dir}/config"

    log "Configuring kubectl..."

    mkdir -p "${kubeconfig_dir}"

    if [ -f /etc/rancher/k3s/k3s.yaml ]; then
        sudo cp /etc/rancher/k3s/k3s.yaml "${kubeconfig_file}"
        sudo chown "$(id -u):$(id -g)" "${kubeconfig_file}"
        chmod 600 "${kubeconfig_file}"
    else
        error "/etc/rancher/k3s/k3s.yaml not found. Is K3s installed?"
    fi

    # Add KUBECONFIG to shell profile if not already present
    local shell_rc="${HOME}/.bashrc"
    if [ -f "${HOME}/.zshrc" ]; then
        shell_rc="${HOME}/.zshrc"
    fi

    if ! grep -q 'KUBECONFIG' "${shell_rc}" 2>/dev/null; then
        echo "" >> "${shell_rc}"
        echo "# K3s / kubectl" >> "${shell_rc}"
        echo "export KUBECONFIG=${kubeconfig_file}" >> "${shell_rc}"
        log "Added KUBECONFIG to ${shell_rc}"
    fi

    export KUBECONFIG="${kubeconfig_file}"
    log "KUBECONFIG set to ${kubeconfig_file}"
}

# ---------------------------------------------------------------------------
# 4. Create namespace
# ---------------------------------------------------------------------------
create_namespace() {
    log "Creating namespace: ${NAMESPACE}"
    sudo k3s kubectl create namespace "${NAMESPACE}" --dry-run=client -o yaml \
        | sudo k3s kubectl apply -f -
    log "Namespace ${NAMESPACE} is ready"
}

# ---------------------------------------------------------------------------
# 5. Install cert-manager (for future TLS)
# ---------------------------------------------------------------------------
install_cert_manager() {
    log "Installing cert-manager ${CERT_MANAGER_VERSION}..."

    if sudo k3s kubectl get namespace cert-manager &>/dev/null; then
        log "cert-manager namespace already exists, skipping install"
    else
        sudo k3s kubectl apply -f \
            "https://github.com/cert-manager/cert-manager/releases/download/${CERT_MANAGER_VERSION}/cert-manager.yaml"

        log "Waiting for cert-manager pods to be ready..."
        sudo k3s kubectl wait --namespace cert-manager \
            --for=condition=ready pod \
            --selector=app.kubernetes.io/instance=cert-manager \
            --timeout=120s || log "WARN: cert-manager pods not ready yet (may need more time)"
    fi
}

# ---------------------------------------------------------------------------
# 6. Print cluster status
# ---------------------------------------------------------------------------
print_status() {
    echo ""
    echo "==========================================="
    echo "  K3s Cluster Setup Complete"
    echo "==========================================="
    echo ""
    echo "--- Node ---"
    sudo k3s kubectl get nodes -o wide
    echo ""
    echo "--- System Pods ---"
    sudo k3s kubectl get pods -n kube-system
    echo ""
    echo "--- Namespaces ---"
    sudo k3s kubectl get namespaces
    echo ""
    echo "--- cert-manager ---"
    sudo k3s kubectl get pods -n cert-manager 2>/dev/null || echo "(not installed)"
    echo ""
    echo "--- Storage Classes ---"
    sudo k3s kubectl get storageclass
    echo ""
    echo "Next steps:"
    echo "  1. Copy secrets.yml.example -> secrets.yml and fill in values"
    echo "  2. Run: scripts/deploy.sh"
    echo ""
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
main() {
    log "Starting K3s setup for Product Intelligence System"
    echo ""

    install_k3s
    wait_for_node
    configure_kubectl
    create_namespace
    install_cert_manager
    print_status
}

main "$@"
