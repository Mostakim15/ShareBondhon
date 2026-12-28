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
