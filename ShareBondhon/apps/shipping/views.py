from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.shipping.models import CourierService, Shipment, ShipmentTracking
from apps.shipping.serializers import CourierServiceSerializer, ShipmentSerializer
from core.permissions import IsManagerOrAdmin, IsVerifiedActive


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
