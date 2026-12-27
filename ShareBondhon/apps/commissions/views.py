from decimal import Decimal, ROUND_HALF_UP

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


def _money(val) -> Decimal:
    return (Decimal(val) if val is not None else Decimal("0.00")).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


def _agg_bucket(qs):
    res = qs.aggregate(
        sales=Sum("sale_amount"),
        commission=Sum("commission_amount"),
        earnings=Sum("seller_earning"),
    )
    return {
        "sales": _money(res["sales"]),
        "commission": _money(res["commission"]),
        "earnings": _money(res["earnings"]),
    }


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

    @extend_schema(tags=["Commissions"], summary="Exact settled/pending/reversed platform commission report")
    def get(self, request):
        settled = _agg_bucket(
            CommissionTransaction.objects.filter(status=CommissionTransaction.Status.SETTLED)
        )
        pending = _agg_bucket(
            CommissionTransaction.objects.filter(status=CommissionTransaction.Status.PENDING)
        )
        reversed_b = _agg_bucket(
            CommissionTransaction.objects.filter(status=CommissionTransaction.Status.REVERSED)
        )
        active_sales = settled["sales"] + pending["sales"]
        active_commission = settled["commission"] + pending["commission"]
        active_earnings = settled["earnings"] + pending["earnings"]

        return Response(
            {
                # Active revenue excludes cancelled/reversed orders
                "total_sales": active_sales,
                "total_commission": active_commission,
                "total_seller_earnings": active_earnings,
                # Exact breakdown by settlement state
                "settled_sales": settled["sales"],
                "settled_commission": settled["commission"],
                "settled_seller_earnings": settled["earnings"],
                "pending_sales": pending["sales"],
                "pending_commission": pending["commission"],
                "pending_seller_earnings": pending["earnings"],
                "reversed_sales": reversed_b["sales"],
                "reversed_commission": reversed_b["commission"],
                "reversed_seller_earnings": reversed_b["earnings"],
            }
        )