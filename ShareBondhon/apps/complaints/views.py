from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.complaints.models import Complaint
from apps.complaints.serializers import ComplaintResolveSerializer, ComplaintSerializer
from core.permissions import IsManagerOrAdmin, IsVerifiedActive


class ComplaintCreateView(generics.CreateAPIView):
    serializer_class = ComplaintSerializer
    permission_classes = [IsVerifiedActive]

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)


class MyComplaintsListView(generics.ListAPIView):
    serializer_class = ComplaintSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        return Complaint.objects.prefetch_related("responses").filter(reporter=self.request.user)


class ManagerComplaintListView(generics.ListAPIView):
    serializer_class = ComplaintSerializer
    permission_classes = [IsManagerOrAdmin]
    queryset = Complaint.objects.prefetch_related("responses").all()


class ManagerResolveComplaintView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Complaints"], summary="Resolve a complaint", request=ComplaintResolveSerializer)
    def post(self, request, pk):
        complaint = Complaint.objects.filter(pk=pk).first()
        if not complaint:
            return Response({"detail": "Complaint not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = ComplaintResolveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        complaint.status = Complaint.Status.RESOLVED
        complaint.resolution = serializer.validated_data["resolution"]
        complaint.manager = getattr(request.user, "manager_profile", None)
        complaint.resolved_at = timezone.now()
        complaint.save(update_fields=["status", "resolution", "manager", "resolved_at"])
        return Response(ComplaintSerializer(complaint).data)
