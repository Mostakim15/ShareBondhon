"""User verification and hashed email OTP models."""

from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import UUIDModel


class UserVerification(UUIDModel):
    """Tracks email, phone, or identity verification status (user_verifications)."""

    class VerificationType(models.TextChoices):
        EMAIL = "EMAIL", "Email"
        PHONE = "PHONE", "Phone"
        IDENTITY = "IDENTITY", "Identity"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        VERIFIED = "VERIFIED", "Verified"
        REJECTED = "REJECTED", "Rejected"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="verifications",
    )
    verification_type = models.CharField(max_length=30, choices=VerificationType.choices)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "user_verifications"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "verification_type", "status"]),
        ]

    def __str__(self):
        return f"{self.user.email} - {self.verification_type} ({self.status})"


class EmailOTP(UUIDModel):
    """Hashed, expiring, single-use OTP code for verification and password resets."""

    class Purpose(models.TextChoices):
        REGISTER = "register", "Registration"
        RESET = "reset", "Password reset"
        PAYOUT = "payout", "Payout verification"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="email_otps",
    )
    purpose = models.CharField(max_length=10, choices=Purpose.choices, db_index=True)
    code_hash = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    expires_at = models.DateTimeField()

    class Meta:
        db_table = "email_otps"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "purpose", "is_used"]),
        ]

    def __str__(self):
        return f"{self.purpose} OTP for {self.user.email}"
