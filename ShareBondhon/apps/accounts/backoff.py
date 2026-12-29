"""Exponential backoff cooldown helper (2^n seconds, capped) using Django cache."""

import time

from django.core.cache import cache

DEFAULT_THRESHOLD = 2       # Enforce cooldown after 2 consecutive failures
BASE_DELAY_SECONDS = 4      # 2^2 * ... -> 4s, 8s, 16s, 32s, 64s, ...
MAX_DELAY_SECONDS = 300     # Cap at 5 minutes
STATE_TTL_SECONDS = 1800    # Auto-expire failure state after 30 minutes of inactivity


def _state_key(scope: str, identifier: str) -> str:
    return f"sb_backoff:{scope}:{identifier.strip().lower()}"


def get_client_ip(request) -> str:
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def get_retry_after(scope: str, identifier: str) -> int:
    """Return remaining cooldown seconds if locked out, else 0."""
    state = cache.get(_state_key(scope, identifier))
    if not state:
        return 0
    remaining = state.get("blocked_until", 0) - time.time()
    return max(0, int(round(remaining)))


def record_failure(
    scope: str,
    identifier: str,
    *,
    threshold: int = DEFAULT_THRESHOLD,
    base_delay: int = BASE_DELAY_SECONDS,
    max_delay: int = MAX_DELAY_SECONDS,
) -> int:
    """Increment failure count and apply 2^n exponential cooldown once threshold is reached."""
    key = _state_key(scope, identifier)
    state = cache.get(key) or {"count": 0, "blocked_until": 0}
    count = int(state.get("count", 0)) + 1
    cooldown = 0
    if count >= threshold:
        exp = count - threshold
        cooldown = min(base_delay * (2**exp), max_delay)
    blocked_until = time.time() + cooldown if cooldown > 0 else 0
    cache.set(key, {"count": count, "blocked_until": blocked_until}, timeout=STATE_TTL_SECONDS)
    return cooldown


def clear_failures(scope: str, identifier: str) -> None:
    """Clear backoff state after successful authentication or verification."""
    cache.delete(_state_key(scope, identifier))
