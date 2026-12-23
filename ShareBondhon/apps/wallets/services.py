"""Atomic seller wallet ledger operations."""

from decimal import Decimal

from django.db import transaction

from apps.wallets.models import FinancialTransaction, SellerPayout, SellerWallet
from core.exceptions import DomainError
from core.utils import generate_reference_number


@transaction.atomic
def credit_pending_earning(*, seller, amount: Decimal, reference_id=None) -> SellerWallet:
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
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
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
    release_amt = min(amount, wallet.pending_balance)
    wallet.pending_balance -= release_amt
    wallet.available_balance += release_amt
    wallet.save(update_fields=["available_balance", "pending_balance", "updated_at"])
    FinancialTransaction.objects.create(
        wallet=wallet,
        transaction_type="EARNING_RELEASED",
        amount=release_amt,
        balance_after=wallet.available_balance,
        reference_type="SellerOrder",
        reference_id=reference_id,
        status="COMPLETED",
    )
    return wallet


@transaction.atomic
def request_payout(
    *, seller, amount: Decimal, payment_method: str, account_reference: str = ""
) -> SellerPayout:
    wallet, _ = SellerWallet.objects.select_for_update().get_or_create(seller=seller)
    if amount <= Decimal("0.00"):
        raise DomainError("Payout amount must be greater than zero.")
    if wallet.available_balance < amount:
        raise DomainError("Insufficient available wallet balance.")

    wallet.available_balance -= amount
    wallet.save(update_fields=["available_balance", "updated_at"])

    payout = SellerPayout.objects.create(
        seller=seller,
        payout_number=generate_reference_number("PAY"),
        amount=amount,
        payment_method=payment_method,
        account_reference=account_reference,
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
