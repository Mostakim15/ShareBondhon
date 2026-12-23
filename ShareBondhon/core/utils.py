"""Reusable helper functions across ShareBondhon modules."""

import secrets
import uuid

from django.utils import timezone
from django.utils.text import slugify


def generate_unique_slug(model_class, value: str, *, slug_field: str = "slug", scope_kwargs=None) -> str:
    """Generate a unique slug for a model, optionally scoped to parent fields."""
    base = slugify(value) or "item"
    candidate = base
    queryset = model_class.objects.all()
    if scope_kwargs:
        queryset = queryset.filter(**scope_kwargs)
    suffix = 1
    while queryset.filter(**{slug_field: candidate}).exists():
        suffix += 1
        candidate = f"{base}-{suffix}"
    return candidate


def generate_reference_number(prefix: str) -> str:
    """Generate a readable, collision-resistant reference code (e.g. ORD-20261223-A1B2C3)."""
    date_part = timezone.now().strftime("%Y%m%d")
    random_part = secrets.token_hex(3).upper()
    return f"{prefix}-{date_part}-{random_part}"


def normalize_username(email: str) -> str:
    """Derive a clean candidate username from an email address."""
    local = email.split("@", 1)[0].lower()
    cleaned = "".join(ch for ch in local if ch.isalnum() or ch in "._-")[:120]
    return cleaned or f"user-{uuid.uuid4().hex[:8]}"
