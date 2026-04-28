from __future__ import annotations

import logging
import random
import time
from functools import wraps
from typing import Any, Callable

import requests

logger = logging.getLogger(__name__)

RETRYABLE_EXCEPTIONS = (
    requests.RequestException,
    TimeoutError,
    ConnectionError,
)


def with_retry(
    max_retries: int = 3,
    backoff_base: float = 2.0,
) -> Callable:
    def decorator(fn: Callable) -> Callable:
        @wraps(fn)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            last_exception: Exception | None = None
            for attempt in range(1, max_retries + 1):
                try:
                    return fn(*args, **kwargs)
                except RETRYABLE_EXCEPTIONS as exc:
                    last_exception = exc
                    if attempt == max_retries:
                        logger.error(
                            "All %d retries exhausted for %s: %s",
                            max_retries,
                            fn.__name__,
                            exc,
                        )
                        raise
                    delay = (backoff_base ** attempt) + random.uniform(0, 1)
                    logger.warning(
                        "Retry %d/%d for %s after %.1fs — %s",
                        attempt,
                        max_retries,
                        fn.__name__,
                        delay,
                        exc,
                    )
                    time.sleep(delay)
            raise last_exception  # type: ignore[misc]

        return wrapper

    return decorator
