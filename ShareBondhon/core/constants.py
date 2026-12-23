"""Shared constants and business defaults for ShareBondhon."""

from decimal import Decimal

DEFAULT_COMMISSION_RATE = Decimal("10.00")
CURRENCY_CODE = "BDT"

OTP_LENGTH = 6
OTP_LIFETIME_MINUTES = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
