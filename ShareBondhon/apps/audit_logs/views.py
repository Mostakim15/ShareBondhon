from rest_framework import generics

from apps.audit_logs.models import AuditLog
from apps.audit_logs.serializers import AuditLogSerializer
from core.permissions import IsManagerOrAdmin


class AuditLogListView(generics.ListAPIView):
    serializer_class = AuditLogSerializer
    permission_classes = [IsManagerOrAdmin]
    queryset = AuditLog.objects.select_related("actor").all()


class AuditLogDetailView(generics.RetrieveAPIView):
    serializer_class = AuditLogSerializer
    permission_classes = [IsManagerOrAdmin]
    queryset = AuditLog.objects.select_related("actor").all()
