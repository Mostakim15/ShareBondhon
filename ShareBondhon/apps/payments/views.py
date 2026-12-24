from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.payments.models import Payment, PaymentTransaction, Refund
from apps.payments.serializers import (
    PaymentSerializer,
    PaymentVerifySerializer,
    RefundSerializer,
)
from core.permissions import IsCustomer, IsManagerOrAdmin, IsVerifiedActive


class PaymentInitiateView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(tags=["Payments"], summary="Initiate payment for an order", request=PaymentSerializer)
    @transaction.atomic
    def post(self, request):
        serializer = PaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = Order.objects.filter(
            pk=serializer.validated_data["order"].id,
            customer=request.user.customer_profile,
        ).first()
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        payment = Payment.objects.create(
            order=order,
            payment_method=serializer.validated_data["payment_method"],
            amount=order.grand_total,
            status=Payment.Status.PENDING,
        )
        order.payment_status = Order.PaymentStatus.PENDING
        order.save(update_fields=["payment_status", "updated_at"])
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class PaymentVerifyView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Payments"], summary="Verify a payment transaction", request=PaymentVerifySerializer)
    @transaction.atomic
    def post(self, request):
        serializer = PaymentVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = Payment.objects.select_related("order").filter(
            pk=serializer.validated_data["payment_id"]
        ).first()
        if not payment:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
        provider_tx_id = serializer.validated_data["provider_transaction_id"].strip()
        if PaymentTransaction.objects.filter(provider_transaction_id=provider_tx_id).exists():
            return Response(
                {"provider_transaction_id": "This transaction ID has already been recorded."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        payment.status = Payment.Status.PAID
        payment.paid_at = timezone.now()
        payment.save(update_fields=["status", "paid_at"])
        PaymentTransaction.objects.create(
            payment=payment,
            provider_transaction_id=provider_tx_id,
            transaction_type="CAPTURE",
            amount=payment.amount,
            status="SUCCESS",
        )
        payment.order.payment_status = Order.PaymentStatus.PAID
        payment.order.save(update_fields=["payment_status", "updated_at"])
        return Response(PaymentSerializer(payment).data)


class PaymentHistoryView(generics.ListAPIView):
    serializer_class = PaymentSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.prefetch_related("transactions").select_related("order")
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_customer:
            return qs.filter(order__customer=user.customer_profile)
        return qs.none()


class PaymentDetailView(generics.RetrieveAPIView):
    serializer_class = PaymentSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.prefetch_related("transactions").select_related("order")
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_customer:
            return qs.filter(order__customer=user.customer_profile)
        return qs.none()


class RefundCreateView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Payments"], summary="Create a refund for a payment", request=RefundSerializer)
    @transaction.atomic
    def post(self, request, pk):
        payment = Payment.objects.select_related("order").filter(pk=pk).first()
        if not payment:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = RefundSerializer(data={**request.data, "payment": str(payment.id)})
        serializer.is_valid(raise_exception=True)
        amount = serializer.validated_data["amount"]
        if amount > payment.amount:
            return Response(
                {"amount": "Refund amount cannot exceed payment amount."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        refund = Refund.objects.create(
            payment=payment,
            order=payment.order,
            manager=getattr(request.user, "manager_profile", None),
            amount=amount,
            reason=serializer.validated_data["reason"],
            status=Refund.Status.APPROVED,
        )
        return Response(RefundSerializer(refund).data, status=status.HTTP_201_CREATED)
