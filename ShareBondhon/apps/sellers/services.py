"""Business logic for seller status transitions, notifications, and audit logging."""

import logging

from django.db import transaction
from django.utils import timezone

from apps.accounts.otp import EmailDeliveryError, send_account_email
from apps.audit_logs.services import log_audit_event
from apps.notifications.services import create_notification
from apps.sellers.models import SellerProfile, SellerStatusHistory, SellerWarning
from apps.wallets.models import SellerWallet

logger = logging.getLogger(__name__)


@transaction.atomic
def transition_seller_status(
    *,
    seller: SellerProfile,
    new_status: str,
    actor_user,
    reason: str = "",
) -> SellerProfile:
    """Update seller status, record history, provision wallet on approval, and notify."""
    old_status = seller.seller_status
    now = timezone.now()
    manager_profile = getattr(actor_user, "manager_profile", None)

    seller.seller_status = new_status
    update_fields = ["seller_status"]
    if new_status == SellerProfile.Status.APPROVED:
        seller.approved_at = now
        seller.approved_by = manager_profile
        update_fields.extend(["approved_at", "approved_by"])
        SellerWallet.objects.get_or_create(seller=seller)
    seller.save(update_fields=update_fields)

    SellerStatusHistory.objects.create(
        seller=seller,
        changed_by=actor_user,
        old_status=old_status,
        new_status=new_status,
        reason=reason,
    )

    log_audit_event(
        actor=actor_user,
        action=f"SELLER_{new_status}",
        target_type="SellerProfile",
        target_id=str(seller.id),
        old_values={"seller_status": old_status},
        new_values={"seller_status": new_status, "reason": reason},
    )

    create_notification(
        user=seller.user,
        title=f"Seller application {new_status.lower()}",
        message=reason or f"Your seller account '{seller.shop_name}' is now {new_status}.",
        notification_type="SELLER_STATUS",
    )

    try:
        send_account_email(
            subject=f"ShareBondhon seller status: {new_status}",
            body=(
                f"Your seller account '{seller.shop_name}' status changed to {new_status}."
                + (f"\nReason: {reason}" if reason else "")
            ),
            recipient=seller.user.email,
        )
    except EmailDeliveryError:
        logger.exception("Failed sending seller status email for seller_id=%s", seller.id)

    return seller


@transaction.atomic
def issue_seller_warning(
    *,
    seller: SellerProfile,
    actor_user,
    message: str,
    warning_type: str = SellerWarning.WarningType.WARNING,
) -> tuple[SellerWarning, int]:
    """Persist a remark or warning for a seller/user, audit it, notify, and email."""
    record = SellerWarning.objects.create(
        seller=seller,
        user=seller.user,
        issued_by=actor_user if getattr(actor_user, "is_authenticated", False) else None,
        warning_type=warning_type,
        message=message,
    )
    total_warnings = SellerWarning.objects.filter(
        user=seller.user,
        warning_type=SellerWarning.WarningType.WARNING,
    ).count()

    label = "Warning" if warning_type == SellerWarning.WarningType.WARNING else "Remark"
    log_audit_event(
        actor=actor_user,
        action=f"SELLER_{warning_type}",
        target_type="SellerProfile",
        target_id=str(seller.id),
        old_values={},
        new_values={
            "warning_type": warning_type,
            "message": message,
            "total_warnings": total_warnings,
            "user_email": seller.user.email,
        },
    )

    title = (
        f"Warning #{total_warnings} for {seller.shop_name}"
        if warning_type == SellerWarning.WarningType.WARNING
        else f"Manager remark for {seller.shop_name}"
    )
    create_notification(
        user=seller.user,
        title=title,
        message=message,
        notification_type=f"SELLER_{warning_type}",
    )

    try:
        send_account_email(
            subject=f"ShareBondhon {label}: {seller.shop_name}",
            body=(
                f"Hello,\n\n"
                f"You have received a new {label.lower()} from ShareBondhon management "
                f"for your shop '{seller.shop_name}':\n\n"
                f"{message}\n\n"
                f"Total recorded warnings on your account: {total_warnings}\n\n"
                f"— ShareBondhon Moderation Team"
            ),
            recipient=seller.user.email,
        )
    except EmailDeliveryError:
        logger.exception("Failed sending seller %s email for seller_id=%s", warning_type, seller.id)

    return record, total_warnings
