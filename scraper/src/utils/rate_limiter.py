from __future__ import annotations

import random
import time


class RateLimiter:
    def __init__(self, min_delay: float = 2.0, max_delay: float = 5.0) -> None:
        self._min_delay = min_delay
        self._max_delay = max_delay
        self._last_request_time: float = 0.0

    def wait(self) -> None:
        now = time.monotonic()
        elapsed = now - self._last_request_time
        delay = random.uniform(self._min_delay, self._max_delay)
        remaining = delay - elapsed
        if remaining > 0:
            time.sleep(remaining)
        self._last_request_time = time.monotonic()

    @property
    def last_request_time(self) -> float:
        return self._last_request_time
