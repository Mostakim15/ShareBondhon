"""Scoped API rate limits for authentication and account recovery."""

from rest_framework.throttling import ScopedRateThrottle


class LoginRateThrottle(ScopedRateThrottle):
    scope = "login"


class OTPRateThrottle(ScopedRateThrottle):
    scope = "otp"


class PasswordResetRateThrottle(ScopedRateThrottle):
    scope = "password_reset"


class RegisterRateThrottle(ScopedRateThrottle):
    scope = "register"
