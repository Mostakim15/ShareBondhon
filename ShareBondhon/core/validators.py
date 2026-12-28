"""Shared field validators for ShareBondhon."""

import re

from django.core.exceptions import ValidationError
from django.utils import timezone

BD_PHONE_REGEX = re.compile(r"^01[3-9]\d{8}$")


def normalize_bd_phone(value: str) -> str:
    """Strip formatting and normalize +880/880 prefix into local 11-digit BD format."""
    digits = re.sub(r"\D", "", str(value or ""))
    if digits.startswith("8801") and len(digits) == 13:
        digits = digits[2:]
    return digits


def validate_phone_number(value: str) -> str:
    """Strictly accept valid Bangladeshi mobile numbers (013–019, 11 digits)."""
    raw = str(value or "").strip()
    if not raw:
        return ""
    cleaned = normalize_bd_phone(raw)
    if not BD_PHONE_REGEX.fullmatch(cleaned):
        raise ValidationError(
            "Enter a valid Bangladeshi mobile number (01XXXXXXXXX, starting with 013–019)."
        )
    return cleaned


def validate_not_expired(value):
    """Ensure medicine expiry dates are strictly in the future."""
    if value <= timezone.localdate():
        raise ValidationError("Medicine expiry date must be in the future.")
    return value
