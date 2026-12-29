from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.addresses.models import Address
from apps.orders.models import Order, SellerOrder
from apps.orders.serializers import (
    CancelOrderSerializer,
    CheckoutSerializer,
    OrderSerializer,
    OrderShipmentSerializer,
    OrderStatusHistorySerializer,
    SellerOrderSerializer,
)
from apps.orders.services import cancel_order, checkout_cart
from core.permissions import IsCustomer, IsSeller, IsVerifiedActive


class CheckoutView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(
        tags=["Orders"],
        summary="Checkout cart into a multi-vendor order",
        request=CheckoutSerializer,
        responses={201: OrderSerializer},
    )
    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        address = Address.objects.filter(
            pk=serializer.validated_data["address_id"],
            user=request.user,
        ).first()
        if not address:
            return Response({"address_id": "Address not found."}, status=status.HTTP_404_NOT_FOUND)
        shipping_zone = (serializer.validated_data.get("shipping_zone") or "").strip().upper()
        shipping_per_seller = serializer.validated_data["shipping_per_seller"]
        if shipping_zone:
            from apps.shipping.models import ShippingRate

            ShippingRate.ensure_defaults()
            rate = ShippingRate.objects.filter(zone=shipping_zone).first()
            if rate:
                shipping_per_seller = rate.charge
        order = checkout_cart(
            user=request.user,
            shipping_address=address,
            shipping_per_seller=shipping_per_seller,
        )
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.prefetch_related(
            "seller_orders__items",
            "seller_orders__shipments__courier",
            "seller_orders__shipments__tracking_events",
            "status_history",
        ).all()
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_customer:
            return qs.filter(customer=user.customer_profile)
        return qs.none()


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.prefetch_related(
            "seller_orders__items",
            "seller_orders__shipments__courier",
            "seller_orders__shipments__tracking_events",
            "status_history",
        ).all()
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_customer:
            return qs.filter(customer=user.customer_profile)
        return qs.none()


class CancelOrderView(APIView):
    permission_classes = [IsVerifiedActive]

    @extend_schema(tags=["Orders"], summary="Cancel an order", request=CancelOrderSerializer)
    def post(self, request, pk):
        user = request.user
        qs = Order.objects.all()
        if not (user.is_manager or user.is_admin_role):
            if not user.is_customer:
                return Response({"detail": "Forbidden."}, status=status.HTTP_403_FORBIDDEN)
            qs = qs.filter(customer=user.customer_profile)
        order = qs.filter(pk=pk).first()
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = CancelOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = cancel_order(order=order, actor_user=user, reason=serializer.validated_data["reason"])
        return Response(OrderSerializer(order).data)


class OrderTrackingView(APIView):
    permission_classes = [IsVerifiedActive]

    @extend_schema(tags=["Orders"], summary="Get order status history and live courier tracking")
    def get(self, request, pk):
        user = request.user
        qs = Order.objects.prefetch_related(
            "status_history",
            "seller_orders__seller",
            "seller_orders__shipments__courier",
            "seller_orders__shipments__tracking_events",
        ).all()
        if not (user.is_manager or user.is_admin_role):
            if not user.is_customer:
                return Response({"detail": "Forbidden."}, status=status.HTTP_403_FORBIDDEN)
            qs = qs.filter(customer=user.customer_profile)
        order = qs.filter(pk=pk).first()
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        shipments_out = []
        for so in order.seller_orders.all():
            for sh in so.shipments.all():
                data = OrderShipmentSerializer(sh).data
                data["shop_name"] = so.seller.shop_name
                shipments_out.append(data)
        return Response(
            {
                "order_number": order.order_number,
                "order_status": order.order_status,
                "payment_status": order.payment_status,
                "shipments": shipments_out,
                "history": OrderStatusHistorySerializer(order.status_history.all(), many=True).data,
            }
        )


class SellerOrderListView(generics.ListAPIView):
    serializer_class = SellerOrderSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return (
            SellerOrder.objects.select_related("order", "seller")
            .prefetch_related("items")
            .filter(seller=self.request.user.seller_profile)
        )
