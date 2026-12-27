from decimal import Decimal, InvalidOperation
from pathlib import Path

from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import EmailOTP
from apps.accounts.otp import EmailDeliveryError, issue_email_otp, verify_email_otp
from apps.wallets.models import (
    FinancialTransaction,
    SellerPaymentMethod,
    SellerPayout,
    SellerWallet,
)
from apps.wallets.serializers import (
    FinancialTransactionSerializer,
    SellerPaymentMethodSerializer,
    SellerPayoutSerializer,
    SellerWalletSerializer,
)
from apps.wallets.services import (
    MAX_SAVED_PAYMENT_METHODS,
    _derive_account_reference,
    process_payout_decision,
    request_payout,
    save_seller_payment_method,
    update_pending_payout,
)
from core.constants import OTP_LIFETIME_MINUTES
from core.exceptions import DomainError
from core.permissions import IsApprovedSeller, IsManagerOrAdmin, IsSeller


def _mask_email(email: str) -> str:
    if "@" not in (email or ""):
        return email or ""
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        return f"{local[0]}***@{domain}"
    return f"{local[:2]}***@{domain}"


def _payout_payload(po, request=None):
    doc_url = None
    doc_name = None
    if po.supporting_document:
        doc_url = (
            request.build_absolute_uri(po.supporting_document.url)
            if request
            else po.supporting_document.url
        )
        doc_name = Path(po.supporting_document.name).name
    return {
        "id": str(po.id),
        "payout_number": po.payout_number,
        "seller_id": str(po.seller_id),
        "shop_name": po.seller.shop_name,
        "seller_email": po.seller.user.email,
        "amount": str(po.amount),
        "payment_method": po.payment_method,
        "account_reference": po.account_reference,
        "payment_details": po.payment_details or {},
        "supporting_document_url": doc_url,
        "supporting_document_name": doc_name,
        "transfer_reference": po.transfer_reference or "",
        "manager_note": po.manager_note or "",
        "status": po.status,
        "processed_at": po.processed_at,
        "updated_at": po.updated_at,
        "created_at": po.created_at,
    }


class MyWalletView(APIView):
    permission_classes = [IsSeller]

    @extend_schema(tags=["Wallets"], summary="Get seller wallet balance", responses={200: SellerWalletSerializer})
    def get(self, request):
        wallet, _ = SellerWallet.objects.get_or_create(seller=request.user.seller_profile)
        return Response(SellerWalletSerializer(wallet).data)


class WalletTransactionListView(generics.ListAPIView):
    serializer_class = FinancialTransactionSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return FinancialTransaction.objects.filter(wallet__seller=self.request.user.seller_profile)


class PayoutSendOTPView(APIView):
    """Send a 6-digit OTP to the seller's registered email before confirming a withdrawal."""

    permission_classes = [IsApprovedSeller]

    @extend_schema(tags=["Wallets"], summary="Send withdrawal verification OTP to seller's email")
    def post(self, request):
        raw_amount = request.data.get("amount")
        try:
            amount = Decimal(str(raw_amount))
        except (InvalidOperation, TypeError, ValueError):
            return Response(
                {"detail": "Please enter a valid withdrawal amount."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if amount <= Decimal("0.00"):
            return Response(
                {"detail": "Payout amount must be greater than zero."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        wallet, _ = SellerWallet.objects.get_or_create(seller=request.user.seller_profile)
        if wallet.available_balance < amount:
            return Response(
                {"detail": "Insufficient available wallet balance."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        method = (request.data.get("payment_method") or "").upper().strip()
        ref = (request.data.get("account_reference") or "").strip()
        context_note = f"৳{amount:.2f}" + (f" via {method}" if method else "") + (f" ({ref})" if ref else "")
        try:
            issue_email_otp(request.user, EmailOTP.Purpose.PAYOUT, context_note=context_note)
        except EmailDeliveryError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response(
            {
                "message": f"Verification OTP sent to {_mask_email(request.user.email)}.",
                "masked_email": _mask_email(request.user.email),
                "expires_in_minutes": OTP_LIFETIME_MINUTES,
            },
            status=status.HTTP_200_OK,
        )


class PayoutRequestView(APIView):
    permission_classes = [IsApprovedSeller]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    @extend_schema(
        tags=["Wallets"],
        summary="Verify email OTP and submit a seller payout withdrawal",
        request=SellerPayoutSerializer,
        responses={201: SellerPayoutSerializer},
    )
    def post(self, request):
        otp_code = str(request.data.get("otp_code") or "").strip()
        if not otp_code or len(otp_code) != 6 or not otp_code.isdigit():
            return Response(
                {"detail": "A valid 6-digit email OTP code is required to submit a withdrawal."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = SellerPayoutSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        wallet, _ = SellerWallet.objects.get_or_create(seller=request.user.seller_profile)
        if wallet.available_balance < serializer.validated_data["amount"]:
            return Response(
                {"detail": "Insufficient available wallet balance."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not verify_email_otp(request.user, EmailOTP.Purpose.PAYOUT, otp_code):
            return Response(
                {"detail": "Invalid or expired OTP code. Please request a new OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payout = request_payout(
            seller=request.user.seller_profile,
            amount=serializer.validated_data["amount"],
            payment_method=serializer.validated_data["payment_method"],
            account_reference=serializer.validated_data.get("account_reference", ""),
            payment_details=serializer.validated_data.get("payment_details", {}),
            supporting_document=serializer.validated_data.get("supporting_document"),
        )

        # Optional: save this payment destination if requested and seller has fewer than 2 saved
        save_flag = str(request.data.get("save_payment_method") or "").lower() in ("true", "1", "yes")
        saved_warning = None
        if save_flag:
            try:
                save_seller_payment_method(
                    seller=request.user.seller_profile,
                    payment_method=payout.payment_method,
                    payment_details=payout.payment_details,
                    account_reference=payout.account_reference,
                    label=str(request.data.get("payment_method_label") or ""),
                )
            except DomainError as exc:
                saved_warning = str(exc)

        data = SellerPayoutSerializer(payout, context={"request": request}).data
        if saved_warning:
            data["save_warning"] = saved_warning
        return Response(data, status=status.HTTP_201_CREATED)


class PayoutDetailUpdateView(APIView):
    """Seller views full details or updates their own PENDING payout before manager approval."""

    permission_classes = [IsSeller]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def _get_payout(self, request, pk):
        return SellerPayout.objects.filter(pk=pk, seller=request.user.seller_profile).first()

    @extend_schema(tags=["Wallets"], summary="Get seller payout request details")
    def get(self, request, pk):
        payout = self._get_payout(request, pk)
        if not payout:
            return Response({"detail": "Payout request not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(SellerPayoutSerializer(payout, context={"request": request}).data)

    @extend_schema(tags=["Wallets"], summary="Update seller PENDING payout request before approval")
    def patch(self, request, pk):
        payout = self._get_payout(request, pk)
        if not payout:
            return Response({"detail": "Payout request not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = SellerPayoutSerializer(
            payout, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        updated = update_pending_payout(
            payout=payout,
            seller=request.user.seller_profile,
            amount=serializer.validated_data.get("amount"),
            payment_method=serializer.validated_data.get("payment_method"),
            account_reference=serializer.validated_data.get("account_reference"),
            payment_details=serializer.validated_data.get("payment_details"),
            supporting_document=serializer.validated_data.get("supporting_document"),
        )
        return Response(
            SellerPayoutSerializer(updated, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )


class SellerPaymentMethodListCreateView(APIView):
    """List or create seller's saved payment methods (maximum 2)."""

    permission_classes = [IsSeller]

    @extend_schema(tags=["Wallets"], summary="List seller saved payment methods (max 2)")
    def get(self, request):
        qs = SellerPaymentMethod.objects.filter(seller=request.user.seller_profile)
        return Response(
            {
                "max_allowed": MAX_SAVED_PAYMENT_METHODS,
                "count": qs.count(),
                "results": SellerPaymentMethodSerializer(qs, many=True).data,
            }
        )

    @extend_schema(tags=["Wallets"], summary="Save a seller payment method (max 2)")
    def post(self, request):
        serializer = SellerPaymentMethodSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = save_seller_payment_method(
            seller=request.user.seller_profile,
            payment_method=serializer.validated_data["payment_method"],
            payment_details=serializer.validated_data.get("payment_details", {}),
            account_reference=serializer.validated_data.get("account_reference", ""),
            label=serializer.validated_data.get("label", ""),
            is_default=serializer.validated_data.get("is_default", False),
        )
        return Response(SellerPaymentMethodSerializer(item).data, status=status.HTTP_201_CREATED)


class SellerPaymentMethodDetailView(APIView):
    """Update or delete a saved seller payment method."""

    permission_classes = [IsSeller]

    def _get_item(self, request, pk):
        return SellerPaymentMethod.objects.filter(pk=pk, seller=request.user.seller_profile).first()

    @extend_schema(tags=["Wallets"], summary="Update a saved seller payment method")
    def patch(self, request, pk):
        item = self._get_item(request, pk)
        if not item:
            return Response({"detail": "Saved payment method not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = SellerPaymentMethodSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        old_method = item.payment_method
        new_method = (
            serializer.validated_data["payment_method"].upper().strip()
            if "payment_method" in serializer.validated_data
            else old_method
        )
        item.payment_method = new_method
        if "label" in serializer.validated_data:
            item.label = serializer.validated_data["label"].strip()
        if "payment_details" in serializer.validated_data:
            incoming = serializer.validated_data["payment_details"]
            item.payment_details = (
                dict(incoming) if new_method != old_method else {**(item.payment_details or {}), **incoming}
            )
        item.account_reference = _derive_account_reference(
            new_method,
            serializer.validated_data.get("account_reference", ""),
            item.payment_details or {},
        )
        if serializer.validated_data.get("is_default"):
            SellerPaymentMethod.objects.filter(seller=request.user.seller_profile).exclude(pk=item.pk).update(
                is_default=False
            )
            item.is_default = True
        item.save()
        return Response(SellerPaymentMethodSerializer(item).data, status=status.HTTP_200_OK)

    @extend_schema(tags=["Wallets"], summary="Delete a saved seller payment method")
    def delete(self, request, pk):
        item = self._get_item(request, pk)
        if not item:
            return Response({"detail": "Saved payment method not found."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response({"message": "Saved payment method removed."}, status=status.HTTP_200_OK)


class PayoutHistoryView(generics.ListAPIView):
    serializer_class = SellerPayoutSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return SellerPayout.objects.filter(seller=self.request.user.seller_profile)


class ManagerPayoutListView(APIView):
    """List all seller payout requests for manager processing."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Wallets"], summary="List all seller payout requests (manager/admin)")
    def get(self, request):
        qs = SellerPayout.objects.select_related("seller", "seller__user").all()[:500]
        return Response({"results": [_payout_payload(po, request) for po in qs]})


class ManagerPayoutDecisionView(APIView):
    """Manager approves, marks PAID, or rejects a seller payout request."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Wallets"], summary="Process seller payout (APPROVE / PAID / REJECT)")
    def patch(self, request, pk):
        from apps.audit_logs.models import AuditLog
        from apps.notifications.services import create_notification

        payout = SellerPayout.objects.select_related("seller", "seller__user").filter(pk=pk).first()
        if not payout:
            return Response({"detail": "Payout request not found."}, status=status.HTTP_404_NOT_FOUND)
        action = (request.data.get("action") or "").strip().upper()
        transfer_reference = request.data.get("transfer_reference") or ""
        manager_note = request.data.get("manager_note") or ""
        old_status = payout.status
        payout = process_payout_decision(
            payout=payout,
            action=action,
            actor_user=request.user,
            transfer_reference=transfer_reference,
            manager_note=manager_note,
        )

        AuditLog.objects.create(
            actor=request.user,
            action=f"PAYOUT_{action}",
            target_type="SellerPayout",
            target_id=str(payout.id),
            old_values={"status": old_status},
            new_values={
                "status": payout.status,
                "amount": str(payout.amount),
                "transfer_reference": payout.transfer_reference,
                "manager_note": payout.manager_note,
            },
        )
        create_notification(
            user=payout.seller.user,
            title=f"Payout {payout.payout_number} {payout.status}",
            message=(
                f"Your payout of ৳{payout.amount} has been rejected and refunded to your available wallet balance."
                + (f" Note: {payout.manager_note}" if payout.manager_note else "")
                if payout.status == SellerPayout.Status.REJECTED
                else f"Your payout of ৳{payout.amount} via {payout.payment_method} is now {payout.status}."
                + (f" Ref: {payout.transfer_reference}" if payout.transfer_reference else "")
            ),
            notification_type="WALLET",
        )
        return Response(_payout_payload(payout, request), status=status.HTTP_200_OK)
