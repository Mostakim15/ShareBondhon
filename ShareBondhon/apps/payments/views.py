from decimal import Decimal, InvalidOperation
from urllib.parse import urlencode

from django.conf import settings
from django.db import transaction
from django.db.models import ProtectedError
from django.shortcuts import redirect
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.payments import sslcommerz
from apps.payments.models import Payment, PaymentTransaction, Refund
from apps.payments.serializers import (
    PaymentSerializer,
    PaymentTransactionDetailSerializer,
    PaymentVerifySerializer,
    RefundSerializer,
)
from core.permissions import IsCustomer, IsManagerOrAdmin, IsVerifiedActive


def _init_sslcommerz_for_order(order, user, request):
    """Reuse any existing PENDING SSLCommerz Payment for this order and open a session."""
    payment = Payment.objects.filter(
        order=order,
        payment_method=Payment.Method.SSLCOMMERZ,
        status=Payment.Status.PENDING,
    ).first()
    if payment:
        if payment.amount != order.grand_total:
            payment.amount = order.grand_total
            payment.save(update_fields=["amount"])
    else:
        payment = Payment.objects.create(
            order=order,
            payment_method=Payment.Method.SSLCOMMERZ,
            amount=order.grand_total,
            status=Payment.Status.PENDING,
        )
    tran_id = sslcommerz.build_transaction_id(payment)
    if request is not None:
        backend_url = request.build_absolute_uri("/").rstrip("/")
        # Respect reverse proxy HTTPS headers (e.g., Render / Cloudflare) when DEBUG=False
        if not settings.DEBUG and request.META.get("HTTP_X_FORWARDED_PROTO") == "https":
            backend_url = backend_url.replace("http://", "https://", 1)
    else:
        backend_url = settings.BACKEND_URL

    gw_response = sslcommerz.create_session(
        payment=payment,
        order=order,
        user=user,
        tran_id=tran_id,
        backend_url=backend_url,
    )

    PaymentTransaction.objects.create(
        payment=payment,
        provider_transaction_id=tran_id,
        transaction_type="INITIATE",
        amount=payment.amount,
        status="PENDING",
        provider_response=sslcommerz.sanitize_gateway_response(gw_response),
    )
    order.payment_status = Order.PaymentStatus.PENDING
    order.save(update_fields=["payment_status", "updated_at"])

    return payment, tran_id, gw_response


def _mark_payment_paid(payment, tran_id, tx_response):
    """Idempotently mark a payment and parent order PAID after gateway validation."""
    if payment.status == Payment.Status.PAID:
        return
    payment.status = Payment.Status.PAID
    payment.paid_at = timezone.now()
    payment.save(update_fields=["status", "paid_at"])

    tx = PaymentTransaction.objects.filter(provider_transaction_id=tran_id).first()
    sanitized = sslcommerz.sanitize_gateway_response(tx_response)
    if tx:
        tx.transaction_type = "CAPTURE"
        tx.status = "SUCCESS"
        tx.provider_response = sanitized
        tx.save(update_fields=["transaction_type", "status", "provider_response"])
    else:
        PaymentTransaction.objects.create(
            payment=payment,
            provider_transaction_id=tran_id,
            transaction_type="CAPTURE",
            amount=payment.amount,
            status="SUCCESS",
            provider_response=sanitized,
        )

    order = payment.order
    # Clean up any leftover PENDING duplicate attempts on this same order
    Payment.objects.filter(order=order, status=Payment.Status.PENDING).exclude(pk=payment.pk).delete()
    order.payment_status = Order.PaymentStatus.PAID
    update_fields = ["payment_status", "updated_at"]
    if order.order_status == Order.OrderStatus.PLACED:
        order.order_status = Order.OrderStatus.CONFIRMED
        update_fields.append("order_status")
    order.save(update_fields=update_fields)


def _mark_payment_failed_or_cancelled(tran_id, new_tx_status, payload):
    tx = (
        PaymentTransaction.objects.select_related("payment", "payment__order")
        .filter(provider_transaction_id=tran_id)
        .first()
    )
    if not tx:
        return None
    payment = tx.payment
    if payment.status != Payment.Status.PAID:
        payment.status = Payment.Status.FAILED
        payment.save(update_fields=["status"])
        tx.status = new_tx_status
        tx.provider_response = sslcommerz.sanitize_gateway_response(payload)
        tx.save(update_fields=["status", "provider_response"])

        # Reset parent order back to UNPAID so customer can retry online payment or switch to COD
        order = payment.order
        has_paid = Payment.objects.filter(order=order, status=Payment.Status.PAID).exists()
        if not has_paid and order.payment_status != Order.PaymentStatus.PAID:
            order.payment_status = Order.PaymentStatus.UNPAID
            order.save(update_fields=["payment_status", "updated_at"])
    return payment


def _validate_and_complete(data):
    """Validate SSLCommerz callback/IPN payload server-side and mark paid if valid."""
    tran_id = (data.get("tran_id") or "").strip()
    val_id = (data.get("val_id") or "").strip()
    if not tran_id:
        return False, None, "missing_tran_id"

    tx = (
        PaymentTransaction.objects.select_related("payment", "payment__order")
        .filter(provider_transaction_id=tran_id)
        .first()
    )
    if not tx:
        return False, None, "transaction_not_found"

    payment = tx.payment
    if payment.status == Payment.Status.PAID:
        return True, payment, "already_paid"

    if not val_id:
        return False, payment, "missing_val_id"

    validated = sslcommerz.validate_transaction(val_id)
    gw_status = str(validated.get("status", "")).upper()
    if gw_status not in ("VALID", "VALIDATED"):
        return False, payment, f"invalid_status_{gw_status.lower()}"

    currency = str(validated.get("currency_type") or validated.get("currency") or "BDT").upper()
    if currency != "BDT":
        return False, payment, "invalid_currency"

    try:
        paid_amount = Decimal(str(validated.get("amount", "0")))
    except InvalidOperation:
        return False, payment, "invalid_amount"

    if abs(paid_amount - Decimal(payment.amount)) > Decimal("0.01"):
        return False, payment, "amount_mismatch"

    _mark_payment_paid(payment, tran_id, validated)
    return True, payment, "validated"


def _frontend_payment_redirect(status_label: str, tran_id: str = "", order_number: str = "", reason: str = ""):
    params = {"payment": status_label}
    if tran_id:
        params["tran_id"] = tran_id
    if order_number:
        params["order"] = order_number
    if reason:
        params["reason"] = reason
    return redirect(f"{settings.FRONTEND_URL.rstrip('/')}/account?{urlencode(params)}")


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
        if order.payment_status == Order.PaymentStatus.PAID:
            return Response(
                {"detail": "This order is already paid."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        method = serializer.validated_data["payment_method"]
        if method == Payment.Method.SSLCOMMERZ and sslcommerz.is_configured():
            try:
                payment, tran_id, gw_response = _init_sslcommerz_for_order(order, request.user, request)
            except sslcommerz.SSLCommerzError as exc:
                transaction.set_rollback(True)
                return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
            data = PaymentSerializer(payment).data
            data["tran_id"] = tran_id
            data["gateway_url"] = gw_response["GatewayPageURL"]
            data["sessionkey"] = gw_response.get("sessionkey", "")
            return Response(data, status=status.HTTP_201_CREATED)

        # Reuse existing PENDING payment of the same method (prevents duplicate COD rows)
        payment = Payment.objects.filter(
            order=order,
            payment_method=method,
            status=Payment.Status.PENDING,
        ).first()
        if payment:
            if payment.amount != order.grand_total:
                payment.amount = order.grand_total
                payment.save(update_fields=["amount"])
        else:
            if method == Payment.Method.COD:
                Payment.objects.filter(order=order, status=Payment.Status.PENDING).exclude(
                    payment_method=Payment.Method.COD
                ).delete()
            payment = Payment.objects.create(
                order=order,
                payment_method=method,
                amount=order.grand_total,
                status=Payment.Status.PENDING,
            )
        order.payment_status = Order.PaymentStatus.PENDING
        update_fields = ["payment_status", "updated_at"]
        if method == Payment.Method.COD and order.order_status == Order.OrderStatus.PLACED:
            order.order_status = Order.OrderStatus.CONFIRMED
            update_fields.append("order_status")
        order.save(update_fields=update_fields)
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class SSLCommerzInitView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(tags=["Payments"], summary="Create SSLCommerz Sandbox/Live checkout session")
    @transaction.atomic
    def post(self, request):
        order_id = request.data.get("order") or request.data.get("order_id")
        if not order_id:
            return Response({"order": "order ID is required."}, status=status.HTTP_400_BAD_REQUEST)
        order = Order.objects.filter(
            pk=order_id,
            customer=request.user.customer_profile,
        ).first()
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        if order.order_status == Order.OrderStatus.CANCELLED:
            return Response(
                {"detail": "Cannot pay for a cancelled order."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.payment_status == Order.PaymentStatus.PAID:
            return Response(
                {"detail": "This order is already paid."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.grand_total <= Decimal("0.00"):
            return Response(
                {"detail": "Order amount must be greater than zero."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            payment, tran_id, gw_response = _init_sslcommerz_for_order(order, request.user, request)
        except sslcommerz.SSLCommerzError as exc:
            transaction.set_rollback(True)
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "payment_id": str(payment.id),
                "order_id": str(order.id),
                "order_number": order.order_number,
                "amount": str(payment.amount),
                "currency": "BDT",
                "tran_id": tran_id,
                "sessionkey": gw_response.get("sessionkey", ""),
                "gateway_url": gw_response["GatewayPageURL"],
                "sandbox": settings.SSLCOMMERZ_IS_SANDBOX,
            },
            status=status.HTTP_201_CREATED,
        )


@method_decorator(csrf_exempt, name="dispatch")
class SSLCommerzSuccessView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["Payments"], summary="SSLCommerz success callback (redirects to frontend)")
    @transaction.atomic
    def post(self, request):
        data = request.data
        tran_id = (data.get("tran_id") or "").strip()
        try:
            ok, payment, reason = _validate_and_complete(data)
        except sslcommerz.SSLCommerzError as exc:
            return _frontend_payment_redirect("fail", tran_id=tran_id, reason=str(exc)[:100])
        if ok and payment:
            return _frontend_payment_redirect(
                "success",
                tran_id=tran_id,
                order_number=payment.order.order_number,
            )
        return _frontend_payment_redirect("fail", tran_id=tran_id, reason=reason)


@method_decorator(csrf_exempt, name="dispatch")
class SSLCommerzFailView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["Payments"], summary="SSLCommerz failure callback (redirects to frontend)")
    @transaction.atomic
    def post(self, request):
        data = request.data
        tran_id = (data.get("tran_id") or "").strip()
        payment = _mark_payment_failed_or_cancelled(tran_id, "FAILED", dict(data))
        return _frontend_payment_redirect(
            "fail",
            tran_id=tran_id,
            order_number=payment.order.order_number if payment else "",
            reason=(data.get("error") or "payment_failed")[:100],
        )


@method_decorator(csrf_exempt, name="dispatch")
class SSLCommerzCancelView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["Payments"], summary="SSLCommerz cancel callback (redirects to frontend)")
    @transaction.atomic
    def post(self, request):
        data = request.data
        tran_id = (data.get("tran_id") or "").strip()
        payment = _mark_payment_failed_or_cancelled(tran_id, "CANCELLED", dict(data))
        return _frontend_payment_redirect(
            "cancel",
            tran_id=tran_id,
            order_number=payment.order.order_number if payment else "",
        )


@method_decorator(csrf_exempt, name="dispatch")
class SSLCommerzIPNView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["Payments"], summary="SSLCommerz IPN server-to-server webhook")
    @transaction.atomic
    def post(self, request):
        try:
            ok, payment, reason = _validate_and_complete(request.data)
        except sslcommerz.SSLCommerzError as exc:
            return Response({"ok": False, "detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
        return Response(
            {
                "ok": ok,
                "reason": reason,
                "order_number": payment.order.order_number if payment else None,
            },
            status=status.HTTP_200_OK if ok else status.HTTP_400_BAD_REQUEST,
        )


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
        # Clean up any leftover PENDING duplicate attempts and confirm PLACED order
        Payment.objects.filter(order=payment.order, status=Payment.Status.PENDING).exclude(
            pk=payment.pk
        ).delete()
        payment.order.payment_status = Order.PaymentStatus.PAID
        update_fields = ["payment_status", "updated_at"]
        if payment.order.order_status == Order.OrderStatus.PLACED:
            payment.order.order_status = Order.OrderStatus.CONFIRMED
            update_fields.append("order_status")
        payment.order.save(update_fields=update_fields)
        return Response(PaymentSerializer(payment).data)


class PaymentHistoryView(generics.ListAPIView):
    serializer_class = PaymentSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.prefetch_related("transactions").select_related(
            "order", "order__customer", "order__customer__user"
        )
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
        qs = (
            Payment.objects.prefetch_related(
                "transactions",
                "refunds__manager__user",
                "order__seller_orders__seller",
                "order__seller_orders__items",
            )
            .select_related("order", "order__customer", "order__customer__user")
        )
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_customer:
            return qs.filter(order__customer=user.customer_profile)
        return qs.none()

    def retrieve(self, request, *args, **kwargs):
        payment = self.get_object()
        data = PaymentSerializer(payment).data
        if request.user.is_manager or request.user.is_admin_role:
            order = payment.order
            cp = order.customer
            data["transactions"] = PaymentTransactionDetailSerializer(
                payment.transactions.all(), many=True
            ).data
            data["refunds"] = RefundSerializer(payment.refunds.all(), many=True).data
            from django.db.models import Sum

            refunded_sum = payment.refunds.filter(
                status__in=[Refund.Status.APPROVED, Refund.Status.COMPLETED]
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
            data["already_refunded"] = str(refunded_sum)
            data["remaining_refundable"] = str(max(Decimal("0.00"), payment.amount - refunded_sum))
            data["customer_details"] = {
                "user_id": str(cp.user_id),
                "username": cp.user.username,
                "email": cp.user.email,
                "full_name": cp.full_name or cp.user.username,
                "phone": cp.phone,
                "is_verified": cp.user.is_verified,
            }
            data["order_details"] = {
                "id": str(order.id),
                "order_number": order.order_number,
                "order_status": order.order_status,
                "payment_status": order.payment_status,
                "subtotal": str(order.subtotal),
                "shipping_total": str(order.shipping_total),
                "discount_total": str(order.discount_total),
                "grand_total": str(order.grand_total),
                "shipping_address_snapshot": order.shipping_address_snapshot,
                "created_at": order.created_at,
            }
            data["seller_orders"] = [
                {
                    "id": str(so.id),
                    "seller_id": str(so.seller_id),
                    "shop_name": so.seller.shop_name,
                    "subtotal": str(so.subtotal),
                    "shipping_charge": str(so.shipping_charge),
                    "commission_amount": str(so.commission_amount),
                    "seller_earning": str(so.seller_earning),
                    "status": so.status,
                    "items": [
                        {
                            "id": str(it.id),
                            "product_title": it.product_title,
                            "unit_price": str(it.unit_price),
                            "quantity": it.quantity,
                            "subtotal": str(it.subtotal),
                        }
                        for it in so.items.all()
                    ],
                }
                for so in order.seller_orders.all()
            ]
        return Response(data)


class RefundCreateView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Payments"], summary="Create a refund for a PAID payment", request=RefundSerializer)
    @transaction.atomic
    def post(self, request, pk):
        from django.db.models import Sum

        from apps.audit_logs.models import AuditLog
        from apps.commissions.services import reverse_all_seller_order_commissions
        from apps.notifications.services import create_notification
        from apps.wallets.models import FinancialTransaction
        from apps.wallets.services import (
            debit_released_earning_for_refund,
            reverse_pending_earning,
        )

        payment = (
            Payment.objects.select_for_update()
            .select_related("order", "order__customer__user")
            .filter(pk=pk)
            .first()
        )
        if not payment:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
        if payment.status != Payment.Status.PAID:
            return Response(
                {"detail": f"Only PAID payments can be refunded (current status: {payment.status})."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = RefundSerializer(data={**request.data, "payment": str(payment.id)})
        serializer.is_valid(raise_exception=True)
        amount = serializer.validated_data["amount"]

        already_refunded = payment.refunds.filter(
            status__in=[Refund.Status.APPROVED, Refund.Status.COMPLETED]
        ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        remaining = max(Decimal("0.00"), payment.amount - already_refunded)
        if amount > remaining:
            return Response(
                {
                    "amount": (
                        f"Refund exceeds remaining refundable balance (৳{remaining:.2f})."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        refund = Refund.objects.create(
            payment=payment,
            order=payment.order,
            manager=getattr(request.user, "manager_profile", None),
            amount=amount,
            reason=serializer.validated_data["reason"],
            status=Refund.Status.COMPLETED,
        )
        PaymentTransaction.objects.create(
            payment=payment,
            provider_transaction_id=f"REF-{str(refund.id).replace('-', '')[:12].upper()}",
            transaction_type="REFUND",
            amount=amount,
            status="SUCCESS",
        )

        total_refunded = already_refunded + amount
        is_full_refund = total_refunded >= payment.amount
        if is_full_refund:
            from apps.commissions.models import CommissionTransaction

            payment.status = Payment.Status.REFUNDED
            payment.save(update_fields=["status"])
            order = payment.order
            order.payment_status = Order.PaymentStatus.REFUNDED
            update_fields = ["payment_status", "updated_at"]
            if order.order_status not in (Order.OrderStatus.DELIVERED, Order.OrderStatus.CANCELLED):
                order.order_status = Order.OrderStatus.CANCELLED
                update_fields.append("order_status")
            order.save(update_fields=update_fields)

            # Remove any earlier partial REFUND_ADJUSTMENT rows so reversing originals doesn't double-subtract
            CommissionTransaction.objects.filter(
                order_item__seller_order__order=order,
                transaction_type="REFUND_ADJUSTMENT",
            ).delete()

            # Reverse commissions & seller wallet balances atomically for every sub-order
            for so in order.seller_orders.select_related("seller").all():
                reverse_all_seller_order_commissions(so)
                was_released = FinancialTransaction.objects.filter(
                    transaction_type="EARNING_RELEASED",
                    reference_id=so.id,
                ).exists()
                if was_released:
                    debit_released_earning_for_refund(
                        seller=so.seller,
                        amount=so.seller_earning,
                        reference_id=so.id,
                    )
                else:
                    reverse_pending_earning(
                        seller=so.seller,
                        amount=so.seller_earning,
                        reference_id=so.id,
                    )
                if so.status not in (Order.OrderStatus.DELIVERED, Order.OrderStatus.CANCELLED):
                    so.status = Order.OrderStatus.CANCELLED
                    so.save(update_fields=["status"])
        else:
            # Partial refund: record negative commission adjustment so Platform Commission KPI subtracts immediately!
            from decimal import ROUND_HALF_UP

            from apps.commissions.models import CommissionTransaction

            order = payment.order
            ratio = amount / payment.amount if payment.amount > 0 else Decimal("0.00")
            for so in order.seller_orders.select_related("seller").prefetch_related("items").all():
                first_item = so.items.first()
                if not first_item:
                    continue
                sale_adj = (so.subtotal * ratio).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                comm_adj = (so.commission_amount * ratio).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                earn_adj = (so.seller_earning * ratio).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                CommissionTransaction.objects.create(
                    order_item=first_item,
                    seller=so.seller,
                    rate_snapshot=Decimal("0.00"),
                    sale_amount=-sale_adj,
                    commission_amount=-comm_adj,
                    seller_earning=-earn_adj,
                    transaction_type="REFUND_ADJUSTMENT",
                    status=CommissionTransaction.Status.SETTLED,
                )

        AuditLog.objects.create(
            actor=request.user,
            action="PAYMENT_REFUNDED" if is_full_refund else "PAYMENT_PARTIAL_REFUND",
            target_type="Payment",
            target_id=str(payment.id),
            new_values={
                "order_number": payment.order.order_number,
                "refund_amount": str(amount),
                "total_refunded": str(total_refunded),
                "full_refund": is_full_refund,
                "reason": refund.reason,
            },
        )
        create_notification(
            user=payment.order.customer.user,
            title=f"Refund processed for {payment.order.order_number}",
            message=f"৳{amount:.2f} refund has been processed. Reason: {refund.reason}",
            notification_type="PAYMENT",
        )
        data = RefundSerializer(refund).data
        data["payment_status"] = payment.status
        data["remaining_refundable"] = str(max(Decimal("0.00"), payment.amount - total_refunded))
        return Response(data, status=status.HTTP_201_CREATED)


class ManagerPaymentDeleteView(APIView):
    """Permanently delete a payment record (guarded by ProtectedError + audit log)."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Payments"], summary="Delete a payment record (manager/admin)")
    def delete(self, request, pk):
        from apps.audit_logs.models import AuditLog

        payment = Payment.objects.select_related("order").filter(pk=pk).first()
        if not payment:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
        snapshot = {
            "order_number": payment.order.order_number,
            "payment_method": payment.payment_method,
            "amount": str(payment.amount),
            "status": payment.status,
        }
        try:
            payment.delete()
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This payment has refund records linked to it and cannot be deleted."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        AuditLog.objects.create(
            actor=request.user,
            action="PAYMENT_DELETED",
            target_type="Payment",
            target_id=str(pk),
            old_values=snapshot,
        )
        return Response({"message": "Payment record deleted permanently."}, status=status.HTTP_200_OK)


def _apply_refund_accounting(*, refund, payment, actor_user):
    """Apply completed refund effects atomically: PaymentTransaction, commissions, seller wallets, audit log."""
    from decimal import ROUND_HALF_UP

    from django.db.models import Sum

    from apps.audit_logs.models import AuditLog
    from apps.commissions.models import CommissionTransaction
    from apps.commissions.services import reverse_all_seller_order_commissions
    from apps.notifications.services import create_notification
    from apps.wallets.models import FinancialTransaction
    from apps.wallets.services import (
        debit_released_earning_for_refund,
        reverse_pending_earning,
    )

    amount = refund.amount
    prior_refunded = payment.refunds.exclude(pk=refund.pk).filter(
        status__in=[Refund.Status.APPROVED, Refund.Status.COMPLETED]
    ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
    total_refunded = prior_refunded + amount
    is_full_refund = total_refunded >= payment.amount

    PaymentTransaction.objects.create(
        payment=payment,
        provider_transaction_id=f"REF-{str(refund.id).replace('-', '')[:12].upper()}",
        transaction_type="REFUND",
        amount=amount,
        status="SUCCESS",
    )

    order = payment.order
    if is_full_refund:
        payment.status = Payment.Status.REFUNDED
        payment.save(update_fields=["status"])
        order.payment_status = Order.PaymentStatus.REFUNDED
        update_fields = ["payment_status", "updated_at"]
        if order.order_status not in (Order.OrderStatus.DELIVERED, Order.OrderStatus.CANCELLED):
            order.order_status = Order.OrderStatus.CANCELLED
            update_fields.append("order_status")
        order.save(update_fields=update_fields)

        CommissionTransaction.objects.filter(
            order_item__seller_order__order=order,
            transaction_type="REFUND_ADJUSTMENT",
        ).delete()

        for so in order.seller_orders.select_related("seller").all():
            reverse_all_seller_order_commissions(so)
            was_released = FinancialTransaction.objects.filter(
                transaction_type="EARNING_RELEASED",
                reference_id=so.id,
            ).exists()
            if was_released:
                debit_released_earning_for_refund(
                    seller=so.seller,
                    amount=so.seller_earning,
                    reference_id=so.id,
                )
            else:
                reverse_pending_earning(
                    seller=so.seller,
                    amount=so.seller_earning,
                    reference_id=so.id,
                )
            if so.status not in (Order.OrderStatus.DELIVERED, Order.OrderStatus.CANCELLED):
                so.status = Order.OrderStatus.CANCELLED
                so.save(update_fields=["status"])
    else:
        ratio = amount / payment.amount if payment.amount > 0 else Decimal("0.00")
        for so in order.seller_orders.select_related("seller").prefetch_related("items").all():
            first_item = so.items.first()
            if not first_item:
                continue
            sale_adj = (so.subtotal * ratio).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            comm_adj = (so.commission_amount * ratio).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            earn_adj = (so.seller_earning * ratio).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            CommissionTransaction.objects.create(
                order_item=first_item,
                seller=so.seller,
                rate_snapshot=Decimal("0.00"),
                sale_amount=-sale_adj,
                commission_amount=-comm_adj,
                seller_earning=-earn_adj,
                transaction_type="REFUND_ADJUSTMENT",
                status=CommissionTransaction.Status.SETTLED,
            )

    AuditLog.objects.create(
        actor=actor_user,
        action="PAYMENT_REFUNDED" if is_full_refund else "PAYMENT_PARTIAL_REFUND",
        target_type="Payment",
        target_id=str(payment.id),
        new_values={
            "order_number": order.order_number,
            "refund_amount": str(amount),
            "total_refunded": str(total_refunded),
            "full_refund": is_full_refund,
            "reason": refund.reason,
        },
    )
    create_notification(
        user=order.customer.user,
        title=f"Refund approved for {order.order_number}",
        message=f"৳{amount:.2f} refund has been approved and processed."
        + (f" Note: {refund.manager_note}" if refund.manager_note else ""),
        notification_type="PAYMENT",
    )
    return is_full_refund, max(Decimal("0.00"), payment.amount - total_refunded)


class CustomerRefundRequestCreateView(APIView):
    """Customer submits a refund appeal ONLY AFTER the order is DELIVERED and PAID."""

    permission_classes = [IsCustomer]

    def get_parsers(self):
        from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

        return [JSONParser(), MultiPartParser(), FormParser()]

    @extend_schema(tags=["Payments"], summary="Submit a refund appeal (only after order is DELIVERED)")
    @transaction.atomic
    def post(self, request):
        from django.db.models import Sum

        order_id = request.data.get("order") or request.data.get("order_id")
        if not order_id:
            return Response({"detail": "Please select an order."}, status=status.HTTP_400_BAD_REQUEST)

        order = (
            Order.objects.filter(pk=order_id, customer=request.user.customer_profile)
            .first()
        )
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        # STRICT RULE: No refund appeals before delivery is completed!
        if order.order_status != Order.OrderStatus.DELIVERED:
            return Response(
                {
                    "detail": (
                        "Refund appeals can only be submitted after the order is DELIVERED. "
                        f"Current order status: {order.order_status}."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment = Payment.objects.filter(order=order, status=Payment.Status.PAID).order_by("-paid_at").first()
        if not payment:
            return Response(
                {"detail": "No completed (PAID) payment found for this order."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if Refund.objects.filter(payment=payment, status=Refund.Status.PENDING).exists():
            return Response(
                {"detail": "You already have a PENDING refund appeal for this order."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        already_refunded = payment.refunds.filter(
            status__in=[Refund.Status.APPROVED, Refund.Status.COMPLETED]
        ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        remaining = max(Decimal("0.00"), payment.amount - already_refunded)
        if remaining <= Decimal("0.00"):
            return Response(
                {"detail": "This payment has already been fully refunded."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payload = {
            "payment": str(payment.id),
            "amount": request.data.get("amount") or str(remaining),
            "refund_category": request.data.get("refund_category") or "OTHER",
            "reason": (request.data.get("reason") or "").strip(),
            "payout_method": (request.data.get("payout_method") or "ORIGINAL_METHOD").strip().upper(),
            "payout_account": (request.data.get("payout_account") or "").strip(),
        }
        if request.FILES.get("evidence_file"):
            payload["evidence_file"] = request.FILES["evidence_file"]

        if not payload["reason"]:
            return Response(
                {"reason": "Please describe why you are appealing for a refund."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = RefundSerializer(data=payload, context={"request": request})
        serializer.is_valid(raise_exception=True)
        req_amount = serializer.validated_data["amount"]
        if req_amount > remaining:
            return Response(
                {"amount": f"Amount cannot exceed remaining refundable balance (৳{remaining:.2f})."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        refund = serializer.save(
            order=order,
            requested_by=request.user,
            status=Refund.Status.PENDING,
        )
        return Response(
            RefundSerializer(refund, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class CustomerRefundRequestListView(generics.ListAPIView):
    """List current customer's submitted refund appeals."""

    serializer_class = RefundSerializer
    permission_classes = [IsCustomer]

    def get_queryset(self):
        return (
            Refund.objects.select_related("payment", "order", "order__customer__user", "manager__user")
            .filter(order__customer=self.request.user.customer_profile)
            .order_by("-created_at")
        )


class ManagerRefundRequestListView(generics.ListAPIView):
    """Manager lists all refund appeals across all customers."""

    serializer_class = RefundSerializer
    permission_classes = [IsManagerOrAdmin]

    def get_queryset(self):
        return (
            Refund.objects.select_related("payment", "order", "order__customer__user", "manager__user")
            .order_by("-created_at")
        )


class ManagerRefundRequestDecisionView(APIView):
    """Manager approves (processes refund + commission & wallet reversal) or rejects a refund appeal."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Payments"], summary="Approve or reject a customer refund appeal (manager)")
    @transaction.atomic
    def patch(self, request, pk):
        from apps.audit_logs.models import AuditLog
        from apps.notifications.services import create_notification

        refund = (
            Refund.objects.select_for_update()
            .select_related("payment", "order", "order__customer__user")
            .filter(pk=pk)
            .first()
        )
        if not refund:
            return Response({"detail": "Refund appeal not found."}, status=status.HTTP_404_NOT_FOUND)
        if refund.status != Refund.Status.PENDING:
            return Response(
                {"detail": f"This refund appeal is already finalized ({refund.status})."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        action = (request.data.get("action") or "").strip().upper()
        manager_note = (request.data.get("manager_note") or "").strip()
        refund.manager = getattr(request.user, "manager_profile", None)
        refund.manager_note = manager_note

        if action == "REJECT":
            refund.status = Refund.Status.REJECTED
            refund.save(update_fields=["status", "manager", "manager_note", "updated_at"])
            AuditLog.objects.create(
                actor=request.user,
                action="REFUND_APPEAL_REJECTED",
                target_type="Refund",
                target_id=str(refund.id),
                new_values={"order_number": refund.order.order_number, "manager_note": manager_note},
            )
            create_notification(
                user=refund.order.customer.user,
                title=f"Refund appeal rejected for {refund.order.order_number}",
                message=f"Your refund appeal for ৳{refund.amount:.2f} was rejected."
                + (f" Reason: {manager_note}" if manager_note else ""),
                notification_type="PAYMENT",
            )
            return Response(
                RefundSerializer(refund, context={"request": request}).data,
                status=status.HTTP_200_OK,
            )

        if action == "APPROVE":
            from django.db.models import Sum

            payment = Payment.objects.select_for_update().get(pk=refund.payment_id)
            if payment.status != Payment.Status.PAID:
                return Response(
                    {"detail": f"Payment is no longer PAID (current: {payment.status})."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            already_refunded = payment.refunds.exclude(pk=refund.pk).filter(
                status__in=[Refund.Status.APPROVED, Refund.Status.COMPLETED]
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
            remaining = max(Decimal("0.00"), payment.amount - already_refunded)
            if refund.amount > remaining:
                return Response(
                    {"detail": f"Requested refund exceeds remaining refundable balance (৳{remaining:.2f})."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            refund.status = Refund.Status.COMPLETED
            refund.save(update_fields=["status", "manager", "manager_note", "updated_at"])
            _apply_refund_accounting(refund=refund, payment=payment, actor_user=request.user)
            return Response(
                RefundSerializer(refund, context={"request": request}).data,
                status=status.HTTP_200_OK,
            )

        return Response(
            {"detail": "Invalid action. Use APPROVE or REJECT."},
            status=status.HTTP_400_BAD_REQUEST,
        )
