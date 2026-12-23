from django.db import transaction
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.addresses.models import Address
from apps.addresses.serializers import AddressSerializer
from core.permissions import IsVerifiedActive


@extend_schema_view(
    list=extend_schema(tags=["Addresses"]),
    retrieve=extend_schema(tags=["Addresses"]),
    create=extend_schema(tags=["Addresses"]),
    partial_update=extend_schema(tags=["Addresses"]),
    update=extend_schema(tags=["Addresses"]),
    destroy=extend_schema(tags=["Addresses"]),
)
class AddressViewSet(viewsets.ModelViewSet):
    """CRUD endpoints for the authenticated user's own addresses."""

    serializer_class = AddressSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    @extend_schema(tags=["Addresses"], summary="Mark an address as default")
    @action(detail=True, methods=["post"], url_path="set-default")
    @transaction.atomic
    def set_default(self, request, pk=None):
        address = self.get_object()
        Address.objects.filter(user=request.user, is_default=True).update(is_default=False)
        address.is_default = True
        address.save(update_fields=["is_default"])
        return Response(AddressSerializer(address).data)
