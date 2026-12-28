"""Donation APIs — supports Money donations (with purpose + message) and Product/Bulk donations (required pickup address)."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Q, Sum
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.dashboard.models import Donation
from core.permissions import IsManagerOrAdmin
from core.utils import generate_reference_number
from core.validators import validate_phone_number


class DonationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Donation
        fields = [
            "id",
            "reference_code",
            "donation_type",
            "donor_name",
            "phone",
            "message",
            "amount",
            "purpose",
            "payment_method",
            "transaction_ref",
            "item_category",
            "item_title",
            "quantity",
            "condition",
            "pickup_address",
            "status",
            "manager_note",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_code",
            "status",
            "manager_note",
            "created_at",
            "updated_at",
        ]

    def validate_phone(self, value):
        cleaned = validate_phone_number(value)
        if not cleaned:
            raise serializers.ValidationError("Phone number is required.")
        return cleaned

    def validate(self, attrs):
        dtype = attrs.get("donation_type", Donation.DonationType.PRODUCT)
        if dtype == Donation.DonationType.MONEY:
            amount = Decimal(str(attrs.get("amount") or "0"))
            if amount <= Decimal("0.00"):
                raise serializers.ValidationError(
                    {"amount": "Please enter a valid donation amount greater than 0."}
                )
            # No pickup address required for money donations
            attrs["pickup_address"] = ""
            attrs["item_title"] = ""
            attrs["item_category"] = ""
            attrs["quantity"] = 1
        else:
            item_title = (attrs.get("item_title") or "").strip()
            pickup = (attrs.get("pickup_address") or "").strip()
            qty = int(attrs.get("quantity") or 0)
            if not item_title:
                raise serializers.ValidationError(
                    {"item_title": "Please describe the product/items you are donating."}
                )
            if qty < 1:
                raise serializers.ValidationError(
                    {"quantity": "Quantity must be at least 1."}
                )
            if len(pickup) < 8:
                raise serializers.ValidationError(
                    {
                        "pickup_address": (
                            "Pickup address is required for product/bulk donations (at least 8 characters)."
                        )
                    }
                )
            attrs["amount"] = Decimal("0.00")
            attrs["payment_method"] = ""
            attrs["transaction_ref"] = ""
        return attrs

    def create(self, validated_data):
        request = self.context.get("request")
        donor_user = (
            request.user if request and request.user.is_authenticated else None
        )
        return Donation.objects.create(
            reference_code=generate_reference_number("DON"),
            donor_user=donor_user,
            **validated_data,
        )


class DonationCreateView(APIView):
    """Submit a money or product/bulk donation (guests & authenticated users)."""

    permission_classes = [AllowAny]

    @extend_schema(
        tags=["Dashboard"],
        summary="Submit a money or bulk product donation",
        request=DonationSerializer,
        responses={201: DonationSerializer},
    )
    def post(self, request):
        from apps.notifications.services import create_notification

        serializer = DonationSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        donation = serializer.save()

        # Notify managers
        User = get_user_model()
        managers = User.objects.filter(
            Q(manager_profile__isnull=False) | Q(is_superuser=True)
        ).distinct()
        summary = (
            f"৳{donation.amount} ({donation.purpose})"
            if donation.donation_type == Donation.DonationType.MONEY
            else f"{donation.item_title} ×{donation.quantity}"
        )
        for mgr in managers[:10]:
            create_notification(
                user=mgr,
                title=f"New {donation.donation_type} donation: {donation.reference_code}",
                message=f"{donation.donor_name} donated {summary}.",
                notification_type="GENERAL",
            )

        return Response(DonationSerializer(donation).data, status=status.HTTP_201_CREATED)


class MyDonationListView(APIView):
    """List current logged-in user's submitted donations."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Dashboard"], summary="List my donations")
    def get(self, request):
        qs = Donation.objects.filter(donor_user=request.user)[:200]
        return Response({"results": DonationSerializer(qs, many=True).data})


class ManagerDonationListView(APIView):
    """Manager list of all money and product/bulk donations with summary totals."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="List all donations with totals (manager/admin)")
    def get(self, request):
        qs = Donation.objects.all()
        dtype = (request.query_params.get("donation_type") or "").strip().upper()
        if dtype in (Donation.DonationType.MONEY, Donation.DonationType.PRODUCT):
            qs = qs.filter(donation_type=dtype)
        st = (request.query_params.get("status") or "").strip().upper()
        if st:
            qs = qs.filter(status=st)

        money_total = (
            Donation.objects.filter(donation_type=Donation.DonationType.MONEY)
            .exclude(status=Donation.Status.CANCELLED)
            .aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        product_units = (
            Donation.objects.filter(donation_type=Donation.DonationType.PRODUCT)
            .exclude(status=Donation.Status.CANCELLED)
            .aggregate(total=Sum("quantity"))["total"]
            or 0
        )
        pending_count = Donation.objects.filter(status=Donation.Status.PENDING).count()

        return Response(
            {
                "stats": {
                    "money_total": str(money_total),
                    "product_units": product_units,
                    "pending_count": pending_count,
                },
                "results": DonationSerializer(qs[:500], many=True).data,
            }
        )


class ManagerDonationDecisionView(APIView):
    """Update donation status & manager note."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="Update donation status (manager/admin)")
    def patch(self, request, pk):
        from apps.audit_logs.services import log_audit_event
        from apps.notifications.services import create_notification

        donation = Donation.objects.filter(pk=pk).first()
        if not donation:
            return Response({"detail": "Donation not found."}, status=status.HTTP_404_NOT_FOUND)

        new_status = (request.data.get("status") or "").strip().upper()
        if new_status not in Donation.Status.values:
            return Response(
                {"status": f"Status must be one of: {', '.join(Donation.Status.values)}."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        old_status = donation.status
        donation.status = new_status
        if "manager_note" in request.data:
            donation.manager_note = str(request.data.get("manager_note") or "").strip()[:1000]
        donation.save(update_fields=["status", "manager_note", "updated_at"])

        log_audit_event(
            actor=request.user,
            action=f"DONATION_{new_status}",
            target_type="Donation",
            target_id=str(donation.id),
            old_values={"status": old_status},
            new_values={"status": new_status, "manager_note": donation.manager_note},
        )
        if donation.donor_user_id:
            create_notification(
                user=donation.donor_user,
                title=f"Donation {donation.reference_code} updated: {new_status}",
                message=donation.manager_note or f"Your donation status is now {new_status}.",
                notification_type="GENERAL",
            )
        return Response(DonationSerializer(donation).data)


def _frontend_donation_redirect(params: dict):
    import urllib.parse
    from django.conf import settings
    from django.http import HttpResponseRedirect

    base = settings.FRONTEND_URL.rstrip("/")
    qs = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    return HttpResponseRedirect(f"{base}/donate?{qs}")


def _confirm_donation_from_ssl(donation: Donation, data: dict) -> Donation:
    """Validate & finalize a donation with auto-set Bank Transfer & Transaction ID."""
    from apps.notifications.services import create_notification
    from apps.payments.sslcommerz import SSLCommerzError, validate_transaction

    val_id = (data.get("val_id") or "").strip()
    bank_tran_id = (data.get("bank_tran_id") or "").strip()
    tran_id = (data.get("tran_id") or donation.transaction_ref or "").strip()
    channel = (data.get("card_type") or data.get("card_brand") or data.get("card_issuer") or "").strip()

    # Server-side validation against SSLCommerz when val_id is provided
    if val_id:
        try:
            validated = validate_transaction(val_id)
            v_status = (validated.get("status") or "").upper()
            if v_status not in ("VALID", "VALIDATED"):
                raise SSLCommerzError(f"Invalid transaction status: {v_status}")
            bank_tran_id = (validated.get("bank_tran_id") or bank_tran_id).strip()
            channel = (
                validated.get("card_type")
                or validated.get("card_brand")
                or validated.get("card_issuer")
                or channel
            ).strip()
            paid_amt = Decimal(str(validated.get("amount") or donation.amount))
            if abs(paid_amt - Decimal(str(donation.amount))) > Decimal("1.00"):
                raise SSLCommerzError("Donation amount mismatch.")
        except SSLCommerzError:
            raise

    final_trx = bank_tran_id or tran_id
    if donation.status != Donation.Status.CONFIRMED:
        donation.status = Donation.Status.CONFIRMED
        # Auto-set payment method to Bank Transfer & Transaction ID from SSLCommerz!
        donation.payment_method = "Bank Transfer"
        donation.transaction_ref = final_trx[:100]
        note_parts = ["Paid via SSLCommerz"]
        if channel:
            note_parts.append(f"Channel: {channel}")
        if val_id:
            note_parts.append(f"Val ID: {val_id}")
        donation.manager_note = " · ".join(note_parts)[:1000]
        donation.save(update_fields=["status", "payment_method", "transaction_ref", "manager_note", "updated_at"])

        User = get_user_model()
        managers = User.objects.filter(
            Q(manager_profile__isnull=False) | Q(is_superuser=True)
        ).distinct()
        for mgr in managers[:10]:
            create_notification(
                user=mgr,
                title=f"Donation paid: {donation.reference_code}",
                message=f"{donation.donor_name} donated ৳{donation.amount} via Bank Transfer (TrxID: {final_trx}).",
                notification_type="GENERAL",
            )
        if donation.donor_user_id:
            create_notification(
                user=donation.donor_user,
                title=f"Donation confirmed: {donation.reference_code}",
                message=f"Thank you! ৳{donation.amount} confirmed via Bank Transfer (TrxID: {final_trx}).",
                notification_type="GENERAL",
            )
    return donation


class DonationSSLCommerzInitView(APIView):
    """Create a pending MONEY donation and initialize SSLCommerz Sandbox checkout."""

    permission_classes = [AllowAny]

    @extend_schema(tags=["Dashboard"], summary="Initialize SSLCommerz Sandbox money donation")
    def post(self, request):
        import time
        from apps.payments.sslcommerz import SSLCommerzError, create_donation_session

        payload = dict(request.data)
        payload["donation_type"] = Donation.DonationType.MONEY
        payload["payment_method"] = "SSLCOMMERZ"
        serializer = DonationSerializer(data=payload, context={"request": request})
        serializer.is_valid(raise_exception=True)
        donation = serializer.save()

        short_id = str(donation.id).replace("-", "")[:8].upper()
        tran_id = f"SBDON_{short_id}_{int(time.time())}"
        donation.transaction_ref = tran_id
        donation.save(update_fields=["transaction_ref"])

        donor_email = (
            request.user.email
            if request.user and request.user.is_authenticated
            else "donor@sharebondhon.test"
        )
        backend_url = request.build_absolute_uri("/").rstrip("/")

        try:
            session = create_donation_session(
                donation=donation,
                email=donor_email,
                tran_id=tran_id,
                backend_url=backend_url,
            )
        except SSLCommerzError as exc:
            donation.status = Donation.Status.CANCELLED
            donation.manager_note = str(exc)[:500]
            donation.save(update_fields=["status", "manager_note"])
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "gateway_url": session["GatewayPageURL"],
                "tran_id": tran_id,
                "donation": DonationSerializer(donation).data,
            },
            status=status.HTTP_201_CREATED,
        )


class DonationSSLCommerzSuccessView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        from apps.payments.sslcommerz import SSLCommerzError

        data = request.data
        donation_id = (data.get("value_a") or "").strip()
        tran_id = (data.get("tran_id") or "").strip()
        donation = (
            Donation.objects.filter(pk=donation_id).first()
            if donation_id
            else Donation.objects.filter(transaction_ref=tran_id).first()
        )
        if not donation:
            return _frontend_donation_redirect({"donation": "fail", "reason": "not_found"})
        try:
            _confirm_donation_from_ssl(donation, data)
        except SSLCommerzError as exc:
            return _frontend_donation_redirect(
                {"donation": "fail", "ref": donation.reference_code, "reason": str(exc)[:120]}
            )
        return _frontend_donation_redirect(
            {
                "donation": "success",
                "ref": donation.reference_code,
                "trx": donation.transaction_ref,
                "method": donation.payment_method,
                "amount": str(donation.amount),
            }
        )


class DonationSSLCommerzFailView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        donation_id = (request.data.get("value_a") or "").strip()
        donation = Donation.objects.filter(pk=donation_id).first() if donation_id else None
        if donation and donation.status == Donation.Status.PENDING:
            donation.status = Donation.Status.CANCELLED
            donation.manager_note = "SSLCommerz payment failed."
            donation.save(update_fields=["status", "manager_note", "updated_at"])
        return _frontend_donation_redirect(
            {"donation": "fail", "ref": donation.reference_code if donation else ""}
        )


class DonationSSLCommerzCancelView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        donation_id = (request.data.get("value_a") or "").strip()
        donation = Donation.objects.filter(pk=donation_id).first() if donation_id else None
        if donation and donation.status == Donation.Status.PENDING:
            donation.status = Donation.Status.CANCELLED
            donation.manager_note = "SSLCommerz payment cancelled by donor."
            donation.save(update_fields=["status", "manager_note", "updated_at"])
        return _frontend_donation_redirect(
            {"donation": "cancel", "ref": donation.reference_code if donation else ""}
        )


class DonationSSLCommerzIPNView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        from apps.payments.sslcommerz import SSLCommerzError

        donation_id = (request.data.get("value_a") or "").strip()
        donation = Donation.objects.filter(pk=donation_id).first() if donation_id else None
        if not donation:
            return Response({"detail": "Donation not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            _confirm_donation_from_ssl(donation, request.data)
        except SSLCommerzError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"status": "ok", "reference_code": donation.reference_code})


class DonationAccountSerializer(serializers.ModelSerializer):
    class Meta:
        from apps.dashboard.models import DonationAccount

        model = DonationAccount
        fields = [
            "id",
            "method",
            "account_title",
            "account_number",
            "account_type",
            "bank_name",
            "branch_name",
            "routing_number",
            "instructions",
            "is_active",
            "display_order",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, attrs):
        method = attrs.get("method", getattr(self.instance, "method", "BKASH"))
        number = (attrs.get("account_number", getattr(self.instance, "account_number", "")) or "").strip()
        if method in ("BKASH", "NAGAD"):
            if not number:
                raise serializers.ValidationError({"account_number": f"{method} mobile number is required."})
            attrs["account_number"] = validate_phone_number(number)
        elif method == "BANK":
            bank_name = (attrs.get("bank_name", getattr(self.instance, "bank_name", "")) or "").strip()
            if not bank_name:
                raise serializers.ValidationError({"bank_name": "Bank name is required."})
            if not number:
                raise serializers.ValidationError({"account_number": "Bank account number is required."})
        return attrs


class PublicDonationAccountListView(APIView):
    """Public list of active donation receiving accounts for manual transfers."""

    permission_classes = [AllowAny]

    @extend_schema(tags=["Dashboard"], summary="List active donation receiving accounts (public)")
    def get(self, request):
        from apps.dashboard.models import DonationAccount

        qs = DonationAccount.objects.filter(is_active=True)
        method = (request.query_params.get("method") or "").strip().upper()
        if method:
            qs = qs.filter(method=method)
        return Response({"results": DonationAccountSerializer(qs, many=True).data})


class ManagerDonationAccountListCreateView(APIView):
    """Manager CRUD: list all or add a new donation receiving account."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="List all donation receiving accounts (manager/admin)")
    def get(self, request):
        from apps.dashboard.models import DonationAccount

        return Response(
            {"results": DonationAccountSerializer(DonationAccount.objects.all(), many=True).data}
        )

    @extend_schema(
        tags=["Dashboard"],
        summary="Add a donation receiving account (manager/admin)",
        request=DonationAccountSerializer,
        responses={201: DonationAccountSerializer},
    )
    def post(self, request):
        serializer = DonationAccountSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        account = serializer.save()
        return Response(DonationAccountSerializer(account).data, status=status.HTTP_201_CREATED)


class ManagerDonationAccountDetailView(APIView):
    """Manager CRUD: update, toggle active, or delete a donation receiving account."""

    permission_classes = [IsManagerOrAdmin]

    def patch(self, request, pk):
        from apps.dashboard.models import DonationAccount

        account = DonationAccount.objects.filter(pk=pk).first()
        if not account:
            return Response({"detail": "Account not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = DonationAccountSerializer(account, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        from apps.dashboard.models import DonationAccount

        account = DonationAccount.objects.filter(pk=pk).first()
        if not account:
            return Response({"detail": "Account not found."}, status=status.HTTP_404_NOT_FOUND)
        account.delete()
        return Response({"message": "Donation account deleted."})
