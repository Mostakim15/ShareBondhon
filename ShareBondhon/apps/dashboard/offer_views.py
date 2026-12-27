from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit_logs.models import AuditLog
from apps.dashboard.models import OfferBanner
from apps.dashboard.offer_serializers import OfferBannerSerializer
from core.permissions import IsManagerOrAdmin


class PublicOfferBannerListView(APIView):
    """Public list of active offer, notice, and ad banners for the Store / All Products page."""

    permission_classes = [AllowAny]

    @extend_schema(tags=["Dashboard"], summary="List active offer, notice & ad banners (public)")
    def get(self, request):
        qs = OfferBanner.objects.filter(is_active=True).order_by("display_order", "-created_at")
        return Response(
            {"results": OfferBannerSerializer(qs, many=True, context={"request": request}).data}
        )


class ManagerOfferBannerListCreateView(APIView):
    """Manager lists all offer/notice/ad banners or creates a new one."""

    permission_classes = [IsManagerOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    @extend_schema(tags=["Dashboard"], summary="List all offer/notice/ad banners (manager)")
    def get(self, request):
        qs = OfferBanner.objects.all().order_by("display_order", "-created_at")
        return Response(
            {"results": OfferBannerSerializer(qs, many=True, context={"request": request}).data}
        )

    @extend_schema(tags=["Dashboard"], summary="Create an offer/notice/ad banner (manager)")
    def post(self, request):
        serializer = OfferBannerSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        banner = serializer.save(created_by=request.user)
        AuditLog.objects.create(
            actor=request.user,
            action="OFFER_BANNER_CREATED",
            target_type="OfferBanner",
            target_id=str(banner.id),
            new_values={"title": banner.title, "banner_type": banner.banner_type, "target_type": banner.target_type},
        )
        return Response(
            OfferBannerSerializer(banner, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class ManagerOfferBannerDetailView(APIView):
    """Manager updates or deletes an offer/notice/ad banner."""

    permission_classes = [IsManagerOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def _get_banner(self, pk):
        return OfferBanner.objects.filter(pk=pk).first()

    @extend_schema(tags=["Dashboard"], summary="Update an offer/notice/ad banner (manager)")
    def patch(self, request, pk):
        banner = self._get_banner(pk)
        if not banner:
            return Response({"detail": "Offer banner not found."}, status=status.HTTP_404_NOT_FOUND)
        old_title = banner.title
        old_active = banner.is_active
        serializer = OfferBannerSerializer(
            banner, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        banner = serializer.save()
        AuditLog.objects.create(
            actor=request.user,
            action="OFFER_BANNER_UPDATED",
            target_type="OfferBanner",
            target_id=str(banner.id),
            old_values={"title": old_title, "is_active": old_active},
            new_values={"title": banner.title, "is_active": banner.is_active},
        )
        return Response(
            OfferBannerSerializer(banner, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )

    @extend_schema(tags=["Dashboard"], summary="Delete an offer/notice/ad banner (manager)")
    def delete(self, request, pk):
        banner = self._get_banner(pk)
        if not banner:
            return Response({"detail": "Offer banner not found."}, status=status.HTTP_404_NOT_FOUND)
        snapshot = {"title": banner.title, "banner_type": banner.banner_type}
        banner.delete()
        AuditLog.objects.create(
            actor=request.user,
            action="OFFER_BANNER_DELETED",
            target_type="OfferBanner",
            target_id=str(pk),
            old_values=snapshot,
        )
        return Response({"message": "Offer banner deleted."}, status=status.HTTP_200_OK)
