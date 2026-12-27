"""Email OTP creation, delivery, throttling, and atomic verification services."""

import secrets
import smtplib
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core import mail
from django.core.mail import EmailMessage
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import EmailOTP, User
from core.constants import (
    OTP_LENGTH,
    OTP_LIFETIME_MINUTES,
    OTP_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_SECONDS,
)

OTP_LIFETIME = timedelta(minutes=OTP_LIFETIME_MINUTES)
OTP_RESEND_COOLDOWN = timedelta(seconds=OTP_RESEND_COOLDOWN_SECONDS)


class EmailDeliveryError(Exception):
    """Raised when the configured mail backend fails to deliver an email."""


def send_account_email(*, subject: str, body: str, recipient: str):
    """Send a transactional account email via Django's configured backend/mailer."""
    message = EmailMessage(
        subject=subject,
        body=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[recipient],
    )
    try:
        if hasattr(mail, "mailers"):
            return mail.mailers["default"].send_messages([message])
        return message.send(fail_silently=False)
    except (OSError, smtplib.SMTPException) as exc:
        raise EmailDeliveryError("The account email could not be delivered.") from exc


def issue_email_otp(user: User, purpose: str, context_note: str = "") -> EmailOTP:
    """Invalidate previous active codes and issue a fresh hashed six-digit OTP."""
    code = f"{secrets.randbelow(10**OTP_LENGTH):0{OTP_LENGTH}d}"
    now = timezone.now()
    with transaction.atomic():
        EmailOTP.objects.filter(user=user, purpose=purpose, is_used=False).update(
            is_used=True
        )
        otp = EmailOTP.objects.create(
            user=user,
            purpose=purpose,
            code_hash=make_password(code),
            expires_at=now + OTP_LIFETIME,
        )

    if purpose == EmailOTP.Purpose.REGISTER:
        subject = "Verify your ShareBondhon account"
        body = f"Your verification code is {code}. It expires in {OTP_LIFETIME_MINUTES} minutes."
    elif purpose == EmailOTP.Purpose.PAYOUT:
        subject = "ShareBondhon Withdrawal OTP Verification"
        extra = f"\nRequest details: {context_note}\n" if context_note else "\n"
        body = (
            f"Your OTP to confirm your seller withdrawal request is: {code}\n"
            f"{extra}"
            f"This code expires in {OTP_LIFETIME_MINUTES} minutes. "
            "If you did not initiate this request, please ignore this email and secure your account."
        )
    else:
        subject = "Reset your ShareBondhon password"
        body = f"Your verification code is {code}. It expires in {OTP_LIFETIME_MINUTES} minutes."

    send_account_email(
        subject=subject,
        body=body,
        recipient=user.email,
    )
    return otp


def resend_email_otp(user: User, purpose: str) -> bool:
    """Send a new OTP only after the resend cooldown has elapsed."""
    latest = EmailOTP.objects.filter(user=user, purpose=purpose).first()
    if latest and timezone.now() - latest.created_at < OTP_RESEND_COOLDOWN:
        return False
    issue_email_otp(user, purpose)
    return True


@transaction.atomic
def verify_email_otp(user: User, purpose: str, code: str) -> bool:
    """Atomically verify an OTP with row locking and attempt limiting."""
    otp = (
        EmailOTP.objects.select_for_update()
        .filter(user=user, purpose=purpose, is_used=False)
        .order_by("-created_at")
        .first()
    )
    if otp is None:
        return False

    now = timezone.now()
    if otp.expires_at <= now or otp.attempts >= OTP_MAX_ATTEMPTS:
        otp.is_used = True
        otp.save(update_fields=["is_used"])
        return False

    if not check_password(code, otp.code_hash):
        otp.attempts += 1
        if otp.attempts >= OTP_MAX_ATTEMPTS:
            otp.is_used = True
        otp.save(update_fields=["attempts", "is_used"])
        return False

    otp.is_used = True
    otp.save(update_fields=["is_used"])
    return True
