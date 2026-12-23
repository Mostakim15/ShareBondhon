from decimal import Decimal

from django.db.models import Sum
from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commissions.models import CommissionRate, CommissionTransaction
from apps.commissions.serializers import (
    CommissionRateSerializer,
    CommissionTransactionSerializer,
)
from core.permissions import IsManagerOrAdmin, IsSeller


class CommissionRateListCreateView(generics.ListCreateAPIView):
    serializer_class = CommissionRateSerializer
    permission_classes = [IsManagerOrAdmin]
    queryset = CommissionRate.objects.select_related("category").all()

    def perform_create(self, serializer):
        serializer.save(created_by=getattr(self.request.user, "admin_profile", None))


class CommissionHistoryView(generics.ListAPIView):
    serializer_class = CommissionTransactionSerializer
    permission_classes = [IsManagerOrAdmin]
    queryset = CommissionTransaction.objects.select_related("seller").all()


class MySellerEarningsView(generics.ListAPIView):
    serializer_class = CommissionTransactionSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return CommissionTransaction.objects.filter(seller=self.request.user.seller_profile)


class CommissionReportView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Commissions"], summary="Aggregate platform commission revenue report")
    def get(self, request):
        totals = CommissionTransaction.objects.aggregate(
            total_sales=Sum("sale_amount"),
            total_commission=Sum("commission_amount"),
            total_seller_earnings=Sum("seller_earning"),
        )
        return Response(
            {
                "total_sales": totals["total_sales"] or Decimal("0.00"),
                "total_commission": totals["total_commission"] or Decimal("0.00"),
                "total_seller_earnings": totals["total_seller_earnings"] or Decimal("0.00"),
            }
        )
