from __future__ import annotations

import json
import logging
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer

logger = logging.getLogger(__name__)

_health_state: dict[str, object] = {
    "last_scrape": None,
    "db_connected": False,
}
_state_lock = threading.Lock()


def update_health(*, last_scrape: datetime | None = None, db_connected: bool | None = None) -> None:
    with _state_lock:
        if last_scrape is not None:
            _health_state["last_scrape"] = last_scrape.isoformat()
        if db_connected is not None:
            _health_state["db_connected"] = db_connected


class _HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        with _state_lock:
            body = json.dumps({
                "status": "ok",
                "last_scrape": _health_state["last_scrape"],
                "db_connected": _health_state["db_connected"],
                "checked_at": datetime.now(timezone.utc).isoformat(),
            })
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body.encode("utf-8"))

    def log_message(self, format: str, *args: object) -> None:
        pass


def start_health_server(port: int = 8080) -> threading.Thread:
    server = HTTPServer(("0.0.0.0", port), _HealthHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True, name="health-server")
    thread.start()
    logger.info("Health server listening on port %d", port)
    return thread
