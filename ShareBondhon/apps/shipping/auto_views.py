"""Pluggable Auto Shipping API views (Pathao Sandbox + future courier slots)."""

from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.shipping.models import CourierService, Shipment, ShipmentTracking
from apps.shipping.providers import CourierProviderError, get_provider, list_all_providers
from apps.shipping.views import _serialize_fulfillment
from core.permissions import IsManagerOrAdmin
from core.utils import generate_unique_slug


class AutoProviderListView(APIView):
    """List active and planned (coming soon) auto-shipping courier providers."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="List pluggable auto-shipping courier providers")
    def get(self, request):
        return Response({"providers": list_all_providers()})


class PathaoStoresView(APIView):
    """Fetch merchant pickup stores directly from Pathao API."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Fetch Pathao merchant stores (live API)")
    def get(self, request):
        try:
            stores = get_provider("pathao").list_stores()
            return Response({"stores": stores})
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class PathaoCitiesView(APIView):
    """Fetch Pathao city list directly from Pathao API."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Fetch Pathao cities (live API)")
    def get(self, request):
        try:
            cities = get_provider("pathao").list_cities()
            return Response({"cities": cities})
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class PathaoZonesView(APIView):
    """Fetch Pathao zones for a given city_id."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Fetch Pathao zones for a city (live API)")
    def get(self, request):
        city_id = request.query_params.get("city_id")
        if not city_id:
            return Response({"detail": "city_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            zones = get_provider("pathao").list_zones(int(city_id))
            return Response({"zones": zones})
        except (TypeError, ValueError):
            return Response({"detail": "city_id must be an integer."}, status=status.HTTP_400_BAD_REQUEST)
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class PathaoAreasView(APIView):
    """Fetch Pathao areas for a given zone_id."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Fetch Pathao areas for a zone (live API)")
    def get(self, request):
        zone_id = request.query_params.get("zone_id")
        if not zone_id:
            return Response({"detail": "zone_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            areas = get_provider("pathao").list_areas(int(zone_id))
            return Response({"areas": areas})
        except (TypeError, ValueError):
            return Response({"detail": "zone_id must be an integer."}, status=status.HTTP_400_BAD_REQUEST)
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class RedXStoresView(APIView):
    """Fetch merchant pickup stores directly from RedX API."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Fetch RedX pickup stores (live API)")
    def get(self, request):
        try:
            stores = get_provider("redx").list_stores()
            return Response({"stores": stores})
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class RedXAreasView(APIView):
    """Fetch RedX delivery areas directly from RedX API."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Fetch RedX delivery areas (live API)")
    def get(self, request):
        try:
            areas = get_provider("redx").list_areas()
            return Response({"areas": areas})
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class AutoTrackOrderView(APIView):
    """Fetch live parcel tracking status from a courier provider."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="Fetch live tracking info from courier API")
    def get(self, request, provider_key, consignment_id):
        try:
            info = get_provider(provider_key).get_order_info(consignment_id)
            return Response({"provider": provider_key, "consignment_id": consignment_id, "info": info})
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class AutoDispatchView(APIView):
    """1-click automated parcel booking with a pluggable courier provider (default: Pathao)."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Shipping"], summary="1-click auto-dispatch a SellerOrder via courier API")
    def post(self, request):
        from apps.audit_logs.models import AuditLog
        from apps.notifications.services import create_notification
        from apps.orders.models import Order, OrderStatusHistory, SellerOrder

        seller_order_id = (request.data.get("seller_order_id") or "").strip()
        provider_key = (request.data.get("provider") or "pathao").strip().lower()
        if not seller_order_id:
            return Response(
                {"detail": "seller_order_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            provider = get_provider(provider_key)
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if not provider.is_configured():
            return Response(
                {"detail": f"{provider.name} API credentials are not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        so = (
            SellerOrder.objects.select_related(
                "order",
                "order__customer",
                "order__customer__user",
                "seller",
                "seller__user",
                "seller__business_address",
            )
            .prefetch_related("items", "shipments__courier")
            .filter(pk=seller_order_id)
            .first()
        )
        if not so:
            return Response({"detail": "Seller order not found."}, status=status.HTTP_404_NOT_FOUND)
        if so.status in (Order.OrderStatus.CANCELLED, Order.OrderStatus.DELIVERED):
            return Response(
                {"detail": f"Cannot auto-dispatch an order with status {so.status}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order = so.order
        cod_payment = order.payments.filter(payment_method="COD").exclude(status="FAILED").first()
        is_paid = order.payment_status == Order.PaymentStatus.PAID
        is_cod = bool(cod_payment and not is_paid and order.payment_status != Order.PaymentStatus.REFUNDED)
        if not (is_paid or is_cod):
            return Response(
                {"detail": "Only PAID or confirmed Cash on Delivery (COD) orders can be dispatched."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        drop = order.shipping_address_snapshot or {}
        recipient_name = (
            request.data.get("recipient_name")
            or drop.get("full_name")
            or order.customer.full_name
            or order.customer.user.username
            or "Customer"
        ).strip()
        recipient_phone = (
            request.data.get("recipient_phone")
            or drop.get("phone")
            or order.customer.phone
            or ""
        ).strip()
        addr_parts = [
            drop.get("street_address"),
            drop.get("area"),
            drop.get("upazila"),
            drop.get("district"),
            drop.get("division"),
        ]
        recipient_address = (
            request.data.get("recipient_address")
            or ", ".join(p for p in addr_parts if p)
            or ""
        ).strip()

        if len(recipient_address) < 10:
            return Response(
                {"detail": "Recipient address must be at least 10 characters for courier booking."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not recipient_phone:
            return Response(
                {"detail": "Recipient phone number is required for courier booking."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            item_weight = float(request.data.get("item_weight") or 0.5)
            if item_weight <= 0:
                item_weight = 0.5
        except (TypeError, ValueError):
            item_weight = 0.5

        item_quantity = sum(it.quantity for it in so.items.all()) or 1
        item_description = ", ".join(
            f"{it.product_title} x{it.quantity}" for it in so.items.all()
        )[:240]
        amount_to_collect = (
            0
            if is_paid
            else int(Decimal(str(order.grand_total)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
        )
        special_instruction = (request.data.get("special_instruction") or "").strip()[:200]
        merchant_order_id = f"{order.order_number}-{str(so.id)[:6]}"

        if provider_key == "redx":
            try:
                delivery_area_id = int(request.data.get("delivery_area_id"))
            except (TypeError, ValueError):
                return Response(
                    {"detail": "delivery_area_id must be a valid integer for RedX."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            delivery_area = (
                request.data.get("delivery_area")
                or drop.get("area")
                or drop.get("district")
                or "Dhaka"
            ).strip()
            payload = {
                "customer_name": recipient_name[:100],
                "customer_phone": recipient_phone[:20],
                "delivery_area": delivery_area[:100],
                "delivery_area_id": delivery_area_id,
                "customer_address": recipient_address[:220],
                "merchant_invoice_id": merchant_order_id,
                "cash_collection_amount": str(amount_to_collect),
                "parcel_weight": max(100, int(round(item_weight * 1000))),
                "instruction": special_instruction,
                "value": int(
                    Decimal(str(so.subtotal)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
                ),
            }
            pickup_store_raw = request.data.get("pickup_store_id") or request.data.get("store_id")
            if pickup_store_raw not in (None, "", 0, "0"):
                try:
                    payload["pickup_store_id"] = int(pickup_store_raw)
                except (TypeError, ValueError):
                    return Response(
                        {"detail": "pickup_store_id must be an integer."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
        else:
            # Pathao-required integer routing IDs
            try:
                store_id = int(request.data.get("store_id"))
                recipient_city = int(request.data.get("recipient_city"))
                recipient_zone = int(request.data.get("recipient_zone"))
            except (TypeError, ValueError):
                return Response(
                    {"detail": "store_id, recipient_city, and recipient_zone must be valid integers."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            recipient_area_raw = request.data.get("recipient_area")
            recipient_area = None
            if recipient_area_raw not in (None, "", 0, "0"):
                try:
                    recipient_area = int(recipient_area_raw)
                except (TypeError, ValueError):
                    return Response(
                        {"detail": "recipient_area must be an integer."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            payload = {
                "store_id": store_id,
                "merchant_order_id": merchant_order_id,
                "recipient_name": recipient_name[:100],
                "recipient_phone": recipient_phone[:20],
                "recipient_address": recipient_address[:220],
                "recipient_city": recipient_city,
                "recipient_zone": recipient_zone,
                "delivery_type": 48,
                "item_type": 2,
                "special_instruction": special_instruction,
                "item_quantity": item_quantity,
                "item_weight": round(item_weight, 2),
                "amount_to_collect": amount_to_collect,
                "item_description": item_description,
            }
            if recipient_area:
                payload["recipient_area"] = recipient_area

        # Call external courier API outside DB transaction so no DB locks are held
        try:
            result = provider.create_order(payload)
        except CourierProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        consignment_id = result["consignment_id"]
        now = timezone.now()

        with transaction.atomic():
            courier = (
                CourierService.objects.filter(slug=provider.key).first()
                or CourierService.objects.filter(name__iexact=provider.name).first()
            )
            if not courier:
                courier = CourierService.objects.create(
                    name=provider.name[:120],
                    slug=generate_unique_slug(CourierService, provider.key),
                    website=provider.get_base_url(),
                    is_active=True,
                )

            pickup_snap = (
                so.seller.business_address.to_snapshot()
                if so.seller.business_address
                else {"note": "Not set"}
            )
            shipment = so.shipments.order_by("-booked_at").first()
            if shipment:
                shipment.courier = courier
                shipment.tracking_number = consignment_id
                shipment.shipment_status = Shipment.Status.BOOKED
                shipment.booked_by = getattr(request.user, "manager_profile", None)
                shipment.booked_at = now
                shipment.delivery_charge = so.shipping_charge
                shipment.save()
            else:
                shipment = Shipment.objects.create(
                    seller_order=so,
                    courier=courier,
                    booked_by=getattr(request.user, "manager_profile", None),
                    tracking_number=consignment_id,
                    pickup_address_snapshot=pickup_snap,
                    drop_address_snapshot=drop,
                    delivery_charge=so.shipping_charge,
                    shipment_status=Shipment.Status.BOOKED,
                    booked_at=now,
                )

            ShipmentTracking.objects.create(
                shipment=shipment,
                status=Shipment.Status.BOOKED,
                description=f"Auto-dispatched via {provider.name} ({provider.environment}). Consignment: {consignment_id}",
                event_time=now,
            )

            old_so_status = so.status
            so.status = Order.OrderStatus.SHIPPED
            so.save(update_fields=["status"])

            old_order_status = order.order_status
            if order.order_status in (
                Order.OrderStatus.PLACED,
                Order.OrderStatus.CONFIRMED,
                Order.OrderStatus.PROCESSING,
            ):
                order.order_status = Order.OrderStatus.SHIPPED
                order.save(update_fields=["order_status", "updated_at"])

            OrderStatusHistory.objects.create(
                order=order,
                manager=getattr(request.user, "manager_profile", None),
                old_status=old_so_status,
                new_status=Order.OrderStatus.SHIPPED,
                note=f"Auto-dispatched via {provider.name} (Tracking: {consignment_id}, COD: ৳{amount_to_collect})",
            )
            AuditLog.objects.create(
                actor=request.user,
                action="AUTO_SHIPPING_DISPATCH",
                target_type="SellerOrder",
                target_id=str(so.id),
                old_values={"status": old_so_status, "order_status": old_order_status},
                new_values={
                    "provider": provider.key,
                    "environment": provider.environment,
                    "consignment_id": consignment_id,
                    "amount_to_collect": amount_to_collect,
                    "status": so.status,
                },
            )
            create_notification(
                user=order.customer.user,
                title=f"Order {order.order_number} shipped via {provider.name}",
                message=f"Your parcel from {so.seller.shop_name} has been booked with {provider.name}. Tracking: {consignment_id}",
                notification_type="DELIVERY_UPDATE",
            )

        so.refresh_from_db()
        return Response(
            {
                "dispatch": result,
                "amount_to_collect": amount_to_collect,
                "fulfillment": _serialize_fulfillment(so),
            },
            status=status.HTTP_200_OK,
        )
