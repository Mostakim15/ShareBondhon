"""Atomic, idempotent seller wallet ledger operations."""

from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.wallets.models import (
    FinancialTransaction,
    SellerPaymentMethod,
    SellerPayout,
    SellerWallet,
)
from core.exceptions import DomainError
from core.utils import generate_reference_number


def _derive_account_reference(payment_method: str, account_reference: str, payment_details: dict) -> str:
    ref = (account_reference or "").strip()
    if ref:
        return ref
    method = (payment_method or "").upper()
    if method == "BANK":
        bank = payment_details.get("bank_name", "")
        acct = payment_details.get("account_number", "")
        if bank and acct:
            return f"{bank} · {acct}"
        return acct or bank
    return payment_details.get("mobile_number", "")


@transaction.atomic
def credit_pending_earning(*, seller, amount: Decimal, reference_id=None) -> SellerWallet:
    """Credit a newly placed SellerOrder's net earning to pending_balance (idempotent)."""
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
    if reference_id and FinancialTransaction.objects.filter(
        wallet=wallet,
        transaction_type="PENDING_EARNING",
        reference_id=reference_id,
    ).exists():
        return wallet

    amount = Decimal(amount)
    wallet.pending_balance += amount
    wallet.save(update_fields=["pending_balance", "updated_at"])
    FinancialTransaction.objects.create(
        wallet=wallet,
        transaction_type="PENDING_EARNING",
        amount=amount,
        balance_after=wallet.available_balance,
        reference_type="SellerOrder",
        reference_id=reference_id,
        status="PENDING",
    )
    return wallet


@transaction.atomic
def release_earning_to_available(*, seller, amount: Decimal, reference_id=None) -> SellerWallet:
    """Move a delivered SellerOrder's net earning from pending_balance to available_balance (idempotent)."""
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
    if reference_id and FinancialTransaction.objects.filter(
        wallet=wallet,
        transaction_type="EARNING_RELEASED",
        reference_id=reference_id,
    ).exists():
        return wallet

    amount = Decimal(amount)
    release_from_pending = min(amount, wallet.pending_balance)
    wallet.pending_balance -= release_from_pending
    wallet.available_balance += amount
    wallet.save(update_fields=["available_balance", "pending_balance", "updated_at"])
    FinancialTransaction.objects.create(
        wallet=wallet,
        transaction_type="EARNING_RELEASED",
        amount=amount,
        balance_after=wallet.available_balance,
        reference_type="SellerOrder",
        reference_id=reference_id,
        status="COMPLETED",
    )
    return wallet


@transaction.atomic
def reverse_pending_earning(*, seller, amount: Decimal, reference_id=None) -> SellerWallet:
    """Reverse a cancelled SellerOrder's earning out of pending_balance (idempotent)."""
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
    if reference_id and FinancialTransaction.objects.filter(
        wallet=wallet,
        transaction_type="EARNING_REVERSED",
        reference_id=reference_id,
    ).exists():
        return wallet

    amount = Decimal(amount)
    deduct = min(amount, wallet.pending_balance)
    wallet.pending_balance -= deduct
    wallet.save(update_fields=["pending_balance", "updated_at"])
    FinancialTransaction.objects.create(
        wallet=wallet,
        transaction_type="EARNING_REVERSED",
        amount=-deduct,
        balance_after=wallet.available_balance,
        reference_type="SellerOrder",
        reference_id=reference_id,
        status="REVERSED",
    )
    return wallet


@transaction.atomic
def debit_released_earning_for_refund(*, seller, amount: Decimal, reference_id=None) -> SellerWallet:
    """Debit a refunded SellerOrder's previously-released earning from available_balance (idempotent)."""
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
    if reference_id and FinancialTransaction.objects.filter(
        wallet=wallet,
        transaction_type="REFUND_DEDUCTION",
        reference_id=reference_id,
    ).exists():
        return wallet

    amount = Decimal(amount)
    deduct = min(amount, wallet.available_balance)
    wallet.available_balance -= deduct
    wallet.save(update_fields=["available_balance", "updated_at"])
    FinancialTransaction.objects.create(
        wallet=wallet,
        transaction_type="REFUND_DEDUCTION",
        amount=-deduct,
        balance_after=wallet.available_balance,
        reference_type="SellerOrder",
        reference_id=reference_id,
        status="REVERSED",
    )
    return wallet


@transaction.atomic
def request_payout(
    *,
    seller,
    amount: Decimal,
    payment_method: str,
    account_reference: str = "",
    payment_details: dict | None = None,
    supporting_document=None,
) -> SellerPayout:
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
    amount = Decimal(amount)
    if amount <= Decimal("0.00"):
        raise DomainError("Payout amount must be greater than zero.")
    if wallet.available_balance < amount:
        raise DomainError("Insufficient available wallet balance.")

    details = payment_details if isinstance(payment_details, dict) else {}
    method = (payment_method or "").upper().strip()
    ref = _derive_account_reference(method, account_reference, details)

    wallet.available_balance -= amount
    wallet.save(update_fields=["available_balance", "updated_at"])

    payout = SellerPayout.objects.create(
        seller=seller,
        payout_number=generate_reference_number("PAY"),
        amount=amount,
        payment_method=method,
        account_reference=ref,
        payment_details=details,
        supporting_document=supporting_document,
        status=SellerPayout.Status.PENDING,
    )
    FinancialTransaction.objects.create(
        wallet=wallet,
        payout=payout,
        transaction_type="PAYOUT_REQUEST",
        amount=-amount,
        balance_after=wallet.available_balance,
        reference_type="SellerPayout",
        reference_id=payout.id,
        status="PENDING",
    )
    return payout


@transaction.atomic
def update_pending_payout(
    *,
    payout: SellerPayout,
    seller,
    amount: Decimal | None = None,
    payment_method: str | None = None,
    account_reference: str | None = None,
    payment_details: dict | None = None,
    supporting_document=None,
) -> SellerPayout:
    """Allow a seller to update their own PENDING payout before manager approval without losing data."""
    payout = SellerPayout.objects.select_for_update().get(pk=payout.pk)
    if payout.seller_id != seller.id:
        raise DomainError("You do not have permission to edit this payout request.")
    if payout.status != SellerPayout.Status.PENDING:
        raise DomainError("Only PENDING payout requests can be updated before manager approval.")

    update_fields = ["updated_at"]

    if amount is not None:
        new_amount = Decimal(amount)
        if new_amount <= Decimal("0.00"):
            raise DomainError("Payout amount must be greater than zero.")
        delta = new_amount - payout.amount
        if delta != Decimal("0.00"):
            wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
            if delta > Decimal("0.00") and wallet.available_balance < delta:
                raise DomainError("Insufficient available wallet balance for the increased amount.")
            wallet.available_balance -= delta
            wallet.save(update_fields=["available_balance", "updated_at"])
            payout.amount = new_amount
            update_fields.append("amount")
            FinancialTransaction.objects.filter(
                payout=payout, transaction_type="PAYOUT_REQUEST"
            ).update(amount=-new_amount, balance_after=wallet.available_balance)

    old_method = payout.payment_method
    new_method = (payment_method.upper().strip() if payment_method else old_method)
    if payment_method:
        payout.payment_method = new_method
        update_fields.append("payment_method")

    merged_details = dict(payout.payment_details or {})
    if payment_details is not None:
        merged_details = dict(payment_details) if new_method != old_method else {**merged_details, **payment_details}
        payout.payment_details = merged_details
        update_fields.append("payment_details")

    if account_reference is not None or payment_details is not None or payment_method:
        payout.account_reference = _derive_account_reference(
            new_method,
            account_reference if account_reference is not None else "",
            payout.payment_details or {},
        )
        update_fields.append("account_reference")

    if supporting_document is not None:
        payout.supporting_document = supporting_document
        update_fields.append("supporting_document")

    payout.save(update_fields=list(dict.fromkeys(update_fields)))
    return payout


@transaction.atomic
def process_payout_decision(
    *,
    payout: SellerPayout,
    action: str,
    actor_user,
    transfer_reference: str = "",
    manager_note: str = "",
) -> SellerPayout:
    """Manager approves, marks PAID, or rejects a seller payout (refunds wallet on REJECT)."""
    payout = SellerPayout.objects.select_for_update().select_related("seller").get(pk=payout.pk)
    action = action.upper().strip()
    admin_profile = getattr(actor_user, "admin_profile", None)
    now = timezone.now()

    if payout.status in (SellerPayout.Status.PAID, SellerPayout.Status.REJECTED):
        raise DomainError(f"Payout is already finalized ({payout.status}).")

    update_fields = ["processed_by", "updated_at"]
    if transfer_reference:
        payout.transfer_reference = transfer_reference.strip()
        update_fields.append("transfer_reference")
    if manager_note:
        payout.manager_note = manager_note.strip()
        update_fields.append("manager_note")

    if action == "APPROVE":
        payout.status = SellerPayout.Status.APPROVED
        payout.processed_by = admin_profile
        update_fields.append("status")
        payout.save(update_fields=list(dict.fromkeys(update_fields)))
    elif action == "PAID":
        payout.status = SellerPayout.Status.PAID
        payout.processed_by = admin_profile
        payout.processed_at = now
        update_fields.extend(["status", "processed_at"])
        payout.save(update_fields=list(dict.fromkeys(update_fields)))
        FinancialTransaction.objects.filter(payout=payout, transaction_type="PAYOUT_REQUEST").update(
            status="COMPLETED"
        )
    elif action == "REJECT":
        wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=payout.seller)
        wallet.available_balance += payout.amount
        wallet.save(update_fields=["available_balance", "updated_at"])
        payout.status = SellerPayout.Status.REJECTED
        payout.processed_by = admin_profile
        payout.processed_at = now
        update_fields.extend(["status", "processed_at"])
        payout.save(update_fields=list(dict.fromkeys(update_fields)))
        FinancialTransaction.objects.filter(payout=payout, transaction_type="PAYOUT_REQUEST").update(
            status="REVERSED"
        )
        FinancialTransaction.objects.create(
            wallet=wallet,
            payout=payout,
            transaction_type="PAYOUT_REJECTED_REFUND",
            amount=payout.amount,
            balance_after=wallet.available_balance,
            reference_type="SellerPayout",
            reference_id=payout.id,
            status="COMPLETED",
        )
    else:
        raise DomainError("Invalid action. Use APPROVE, PAID, or REJECT.")

    return payout


MAX_SAVED_PAYMENT_METHODS = 2


@transaction.atomic
def save_seller_payment_method(
    *,
    seller,
    payment_method: str,
    payment_details: dict | None = None,
    account_reference: str = "",
    label: str = "",
    is_default: bool = False,
) -> SellerPaymentMethod:
    """Save a reusable seller payout destination (strictly max 2 per seller)."""
    existing_count = SellerPaymentMethod.objects.select_for_update().filter(seller=seller).count()
    if existing_count >= MAX_SAVED_PAYMENT_METHODS:
        raise DomainError(
            "You can save a maximum of 2 payment methods. Please remove or edit an existing one."
        )
    method = (payment_method or "").upper().strip()
    details = payment_details if isinstance(payment_details, dict) else {}
    ref = _derive_account_reference(method, account_reference, details)
    clean_label = (label or "").strip() or (f"{method} — {ref}" if ref else method)

    if is_default or existing_count == 0:
        SellerPaymentMethod.objects.filter(seller=seller).update(is_default=False)
        is_default = True

    return SellerPaymentMethod.objects.create(
        seller=seller,
        label=clean_label[:80],
        payment_method=method,
        account_reference=ref,
        payment_details=details,
        is_default=is_default,
    )
