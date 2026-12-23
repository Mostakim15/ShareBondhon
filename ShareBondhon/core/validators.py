"""Shared field validators for ShareBondhon."""

import re

from django.core.exceptions import ValidationError
from django.utils import timezone

PHONE_REGEX = re.compile(r"^\+?[0-9\-\s]{7,20}$")


def validate_phone_number(value: str) -> str:
    """Validate basic phone format suitable for Bangladesh and international numbers."""
    if value and not PHONE_REGEX.fullmatch(value.strip()):
        raise ValidationError("Enter a valid phone number.")
    return value.strip()


def validate_not_expired(value):
    """Ensure medicine expiry dates are strictly in the future."""
    if value <= timezone.localdate():
        raise ValidationError("Medicine expiry date must be in the future.")
    return value
