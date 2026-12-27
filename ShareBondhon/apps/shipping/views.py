from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.shipping.models import CourierService, Shipment, ShipmentTracking, ShippingRate
from apps.shipping.serializers import (
    CourierServiceSerializer,
    ShipmentSerializer,
    ShippingRateSerializer,
)
from core.permissions import IsManagerOrAdmin, IsVerifiedActive


class ShippingRateListView(APIView):
    """Public list of active delivery charges (auto-seeds Inside/Outside Dhaka defaults)."""

    permission_classes = [AllowAny]

    @extend_schema(tags=["Shipping"], summary="Get delivery charges (Inside / Outside Dhaka)")
    def get(self, request):
        rates = ShippingRate.ensure_defaults()
        return Response(ShippingRateSerializer(rates, many=True).data)


class ShippingRateUpdateView(APIView):
    """Manager/Admin endpoint to update Inside Dhaka / Outside Dhaka shipping charge."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(
        tags=["Shipping"],
        summary="Update shipping charge for a zone (manager/admin)",
        request=ShippingRateSerializer,
        responses={200: ShippingRateSerializer},
    )
    def patch(self, request, zone):
        ShippingRate.ensure_defaults()
        rate = ShippingRate.objects.filter(zone=zone.upper()).first()
        if not rate:
            return Response({"detail": "Invalid shipping zone."}, status=status.HTTP_404_NOT_FOUND)
        serializer = ShippingRateSerializer(rate, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(updated_by=request.user)
        return Response(serializer.data)


class CourierListView(generics.ListCreateAPIView):
    serializer_class = CourierServiceSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsManagerOrAdmin()]

    def get_queryset(self):
        return CourierService.objects.filter(is_active=True)


class ShipmentCreateView(generics.ListCreateAPIView):
    serializer_class = ShipmentSerializer
    permission_classes = [IsManagerOrAdmin]
    queryset = Shipment.objects.select_related("courier").prefetch_related("tracking_events").all()


class ShipmentDetailView(generics.RetrieveAPIView):
    serializer_class = ShipmentSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = Shipment.objects.select_related("courier", "seller_order__order").prefetch_related(
            "tracking_events"
        )
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_customer:
            return qs.filter(seller_order__order__customer=user.customer_profile)
        if user.is_seller:
            return qs.filter(seller_order__seller=user.seller_profile)
        return qs.none()


class BookShipmentView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Mark shipment as booked with courier")
    def post(self, request, pk):
        shipment = Shipment.objects.filter(pk=pk).first()
        if not shipment:
            return Response({"detail": "Shipment not found."}, status=status.HTTP_404_NOT_FOUND)
        now = timezone.now()
        shipment.shipment_status = Shipment.Status.BOOKED
        shipment.booked_by = getattr(request.user, "manager_profile", None)
        shipment.booked_at = now
        shipment.save(update_fields=["shipment_status", "booked_by", "booked_at"])
        ShipmentTracking.objects.create(
            shipment=shipment,
            status=Shipment.Status.BOOKED,
            description="Shipment booked with courier.",
            event_time=now,
        )
        return Response(ShipmentSerializer(shipment).data)


class TrackShipmentView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(tags=["Shipping"], summary="Track shipment by tracking number")
    def get(self, request, tracking_id):
        shipment = (
            Shipment.objects.select_related("courier")
            .prefetch_related("tracking_events")
            .filter(tracking_number=tracking_id)
            .first()
        )
        if not shipment:
            return Response({"detail": "Shipment not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(
            {
                "tracking_number": shipment.tracking_number,
                "courier": shipment.courier.name,
                "shipment_status": shipment.shipment_status,
                "events": [
                    {
                        "status": ev.status,
                        "location": ev.location,
                        "description": ev.description,
                        "event_time": ev.event_time,
                    }
                    for ev in shipment.tracking_events.all()
                ],
            }
        )


def _serialize_fulfillment(so):
    order = so.order
    seller = so.seller
    cp = order.customer
    pickup = seller.business_address.to_snapshot() if seller.business_address else None
    latest_shipment = so.shipments.select_related("courier").order_by("-booked_at").first()
    active_payment = (
        order.payments.filter(status="PAID").first()
        or order.payments.filter(payment_method="COD", status="PENDING").first()
        or order.payments.order_by("-created_at").first()
    )
    payment_method = active_payment.payment_method if active_payment else ""
    is_cod = payment_method == "COD" and order.payment_status != "PAID"
    can_ship = order.payment_status == "PAID" or is_cod
    return {
        "seller_order_id": str(so.id),
        "order_id": str(order.id),
        "order_number": order.order_number,
        "order_status": order.order_status,
        "payment_status": order.payment_status,
        "payment_method": payment_method,
        "is_cod": is_cod,
        "can_ship": can_ship,
        "fulfillment_status": so.status,
        "order_grand_total": str(order.grand_total),
        "subtotal": str(so.subtotal),
        "shipping_charge": str(so.shipping_charge),
        "commission_amount": str(so.commission_amount),
        "seller_earning": str(so.seller_earning),
        "created_at": so.created_at,
        "seller": {
            "id": str(seller.id),
            "shop_name": seller.shop_name,
            "email": seller.user.email,
            "phone": (pickup.get("phone") if pickup else "") or "",
            "pickup_address": pickup,
        },
        "customer": {
            "user_id": str(cp.user_id),
            "name": cp.full_name or cp.user.username or cp.user.email,
            "email": cp.user.email,
            "phone": cp.phone or (order.shipping_address_snapshot or {}).get("phone", ""),
        },
        "drop_address": order.shipping_address_snapshot,
        "items": [
            {
                "id": str(it.id),
                "product_title": it.product_title,
                "quantity": it.quantity,
                "unit_price": str(it.unit_price),
                "subtotal": str(it.subtotal),
            }
            for it in so.items.all()
        ],
        "shipment": (
            {
                "id": str(latest_shipment.id),
                "courier_id": str(latest_shipment.courier_id),
                "courier_name": latest_shipment.courier.name,
                "tracking_number": latest_shipment.tracking_number,
                "shipment_status": latest_shipment.shipment_status,
                "booked_at": latest_shipment.booked_at,
                "delivered_at": latest_shipment.delivered_at,
            }
            if latest_shipment
            else None
        ),
        "timeline": [
            {
                "id": str(h.id),
                "old_status": h.old_status,
                "new_status": h.new_status,
                "note": h.note,
                "created_at": h.created_at,
            }
            for h in order.status_history.all().order_by("-created_at")[:15]
        ],
    }


class ManagerFulfillmentListView(APIView):
    """List every SellerOrder with seller pickup address, customer drop address & items."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="List customer/seller order fulfillments for manual courier booking")
    def get(self, request):
        from apps.orders.models import SellerOrder

        qs = (
            SellerOrder.objects.select_related(
                "order",
                "order__customer",
                "order__customer__user",
                "seller",
                "seller__user",
                "seller__business_address",
            )
            .prefetch_related("items", "shipments__courier")
            .order_by("-created_at")
        )
        status_param = (request.query_params.get("status") or "").strip().upper()
        if status_param:
            qs = qs.filter(status=status_param)
        return Response({"results": [_serialize_fulfillment(so) for so in qs[:500]]})


class ManagerFulfillmentStatusView(APIView):
    """Update a SellerOrder fulfillment status (Shipping Ongoing / Completed) and auto-sync parent Order."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Update seller order shipping/delivery status (manager/admin)")
    def patch(self, request, pk):
        from django.db import transaction

        from apps.audit_logs.models import AuditLog
        from apps.notifications.services import create_notification
        from apps.orders.models import Order, OrderStatusHistory, SellerOrder
        from core.utils import generate_unique_slug

        allowed_targets = {
            Order.OrderStatus.PROCESSING,
            Order.OrderStatus.SHIPPED,
            Order.OrderStatus.DELIVERED,
        }
        new_status = (request.data.get("status") or "").strip().upper()
        if new_status not in allowed_targets:
            return Response(
                {"status": f"Status must be one of: {', '.join(sorted(allowed_targets))}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            so = (
                SellerOrder.objects.select_related(
                    "order",
                    "order__customer",
                    "order__customer__user",
                    "seller",
                    "seller__business_address",
                )
                .prefetch_related("items", "shipments__courier")
                .filter(pk=pk)
                .first()
            )
            if not so:
                return Response({"detail": "Seller order not found."}, status=status.HTTP_404_NOT_FOUND)
            if so.status == Order.OrderStatus.CANCELLED:
                return Response(
                    {"detail": "Cannot ship or complete a cancelled order."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Enforce payment gate: only PAID orders or confirmed COD orders can be shipped/delivered
            order = so.order
            cod_payment = order.payments.filter(payment_method="COD").exclude(status="FAILED").first()
            is_allowed_to_ship = order.payment_status == Order.PaymentStatus.PAID or bool(
                cod_payment and order.payment_status != Order.PaymentStatus.REFUNDED
            )
            if not is_allowed_to_ship:
                return Response(
                    {"detail": "Only PAID or confirmed Cash on Delivery (COD) orders can be shipped."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            old_so_status = so.status
            so.status = new_status
            so.save(update_fields=["status"])

            note = (request.data.get("note") or "").strip()
            tracking_number = (request.data.get("tracking_number") or "").strip()
            courier_name = (request.data.get("courier_name") or "").strip()
            courier_id = request.data.get("courier_id")
            now = timezone.now()

            # Optional external courier tracking record
            if tracking_number or courier_id or courier_name:
                courier = None
                if courier_id:
                    courier = CourierService.objects.filter(pk=courier_id).first()
                if not courier and courier_name:
                    courier = CourierService.objects.filter(name__iexact=courier_name).first()
                if not courier and courier_name:
                    courier = CourierService.objects.create(
                        name=courier_name[:120],
                        slug=generate_unique_slug(CourierService, courier_name),
                        is_active=True,
                    )
                if not courier:
                    courier = CourierService.objects.filter(is_active=True).first()
                if not courier:
                    courier = CourierService.objects.create(
                        name="External Courier",
                        slug="external-courier",
                        is_active=True,
                    )

                shipment = so.shipments.order_by("-booked_at").first()
                ship_status = (
                    Shipment.Status.DELIVERED
                    if new_status == Order.OrderStatus.DELIVERED
                    else Shipment.Status.IN_TRANSIT
                    if new_status == Order.OrderStatus.SHIPPED
                    else Shipment.Status.BOOKED
                )
                pickup_snap = (
                    so.seller.business_address.to_snapshot()
                    if so.seller.business_address
                    else {"note": "Not set"}
                )
                drop_snap = so.order.shipping_address_snapshot or {}
                final_tracking = tracking_number or (
                    shipment.tracking_number if shipment else f"EXT-{so.order.order_number}"
                )
                if shipment:
                    shipment.courier = courier
                    shipment.tracking_number = final_tracking
                    shipment.shipment_status = ship_status
                    shipment.delivery_charge = so.shipping_charge
                    if new_status == Order.OrderStatus.SHIPPED and not shipment.booked_at:
                        shipment.booked_at = now
                    if new_status == Order.OrderStatus.DELIVERED:
                        shipment.delivered_at = now
                    shipment.save()
                else:
                    shipment = Shipment.objects.create(
                        seller_order=so,
                        courier=courier,
                        booked_by=getattr(request.user, "manager_profile", None),
                        tracking_number=final_tracking,
                        pickup_address_snapshot=pickup_snap,
                        drop_address_snapshot=drop_snap,
                        delivery_charge=so.shipping_charge,
                        shipment_status=ship_status,
                        booked_at=now,
                        delivered_at=now if new_status == Order.OrderStatus.DELIVERED else None,
                    )
                ShipmentTracking.objects.create(
                    shipment=shipment,
                    status=ship_status,
                    description=note
                    or (
                        "Delivered to customer."
                        if new_status == Order.OrderStatus.DELIVERED
                        else f"Handed over to {courier.name} — shipping ongoing."
                    ),
                    event_time=now,
                )

            # Auto-settle seller earnings & commissions when SellerOrder is DELIVERED
            if new_status == Order.OrderStatus.DELIVERED and old_so_status != Order.OrderStatus.DELIVERED:
                from apps.commissions.services import settle_seller_order_commissions
                from apps.wallets.services import release_earning_to_available

                settle_seller_order_commissions(so)
                release_earning_to_available(
                    seller=so.seller,
                    amount=so.seller_earning,
                    reference_id=so.id,
                )
                create_notification(
                    user=so.seller.user,
                    title=f"Earning settled for {so.order.order_number}",
                    message=(
                        f"৳{so.seller_earning} has been moved from Pending to your Available Balance "
                        f"after delivery (commission: ৳{so.commission_amount})."
                    ),
                    notification_type="WALLET",
                )

            # Auto-sync parent Order status
            order = so.order
            old_order_status = order.order_status
            sibling_statuses = list(
                order.seller_orders.exclude(status=Order.OrderStatus.CANCELLED).values_list(
                    "status", flat=True
                )
            )
            if sibling_statuses and all(s == Order.OrderStatus.DELIVERED for s in sibling_statuses):
                order.order_status = Order.OrderStatus.DELIVERED
                if old_order_status != Order.OrderStatus.DELIVERED:
                    from apps.inventory.services import consume_order_reservations

                    consume_order_reservations(order_id=order.id, actor=request.user)

                # Auto-collect Cash on Delivery payment as PAID once all sub-orders are delivered!
                if cod_payment and cod_payment.status == "PENDING" and order.payment_status != Order.PaymentStatus.PAID:
                    from apps.payments.models import Payment, PaymentTransaction

                    cod_payment.status = Payment.Status.PAID
                    cod_payment.paid_at = now
                    cod_payment.save(update_fields=["status", "paid_at"])
                    PaymentTransaction.objects.create(
                        payment=cod_payment,
                        provider_transaction_id=f"COD-{order.order_number}-{int(now.timestamp())}",
                        transaction_type="CAPTURE",
                        amount=cod_payment.amount,
                        status="SUCCESS",
                    )
                    order.payment_status = Order.PaymentStatus.PAID
                    order.save(update_fields=["order_status", "payment_status", "updated_at"])
                    old_order_status = order.order_status
            elif new_status == Order.OrderStatus.SHIPPED and order.order_status in (
                Order.OrderStatus.PLACED,
                Order.OrderStatus.CONFIRMED,
                Order.OrderStatus.PROCESSING,
            ):
                order.order_status = Order.OrderStatus.SHIPPED
            elif new_status == Order.OrderStatus.PROCESSING and order.order_status in (
                Order.OrderStatus.PLACED,
                Order.OrderStatus.CONFIRMED,
            ):
                order.order_status = Order.OrderStatus.PROCESSING

            if order.order_status != old_order_status:
                order.save(update_fields=["order_status", "updated_at"])

            OrderStatusHistory.objects.create(
                order=order,
                manager=getattr(request.user, "manager_profile", None),
                old_status=old_so_status,
                new_status=new_status,
                note=note
                or (
                    f"{so.seller.shop_name}: {new_status}"
                    + (f" (Tracking: {tracking_number})" if tracking_number else "")
                ),
            )
            AuditLog.objects.create(
                actor=request.user,
                action=f"FULFILLMENT_{new_status}",
                target_type="SellerOrder",
                target_id=str(so.id),
                old_values={"status": old_so_status},
                new_values={
                    "status": new_status,
                    "tracking_number": tracking_number,
                    "courier_name": courier_name,
                    "order_status": order.order_status,
                },
            )
            create_notification(
                user=order.customer.user,
                title=f"Order {order.order_number} update",
                message=(
                    f"Your items from {so.seller.shop_name} have been delivered!"
                    if new_status == Order.OrderStatus.DELIVERED
                    else f"Your parcel from {so.seller.shop_name} is now out for shipping!"
                    + (f" Tracking: {tracking_number}" if tracking_number else "")
                ),
                notification_type="DELIVERY_UPDATE",
            )

        return Response(_serialize_fulfillment(so), status=status.HTTP_200_OK)
