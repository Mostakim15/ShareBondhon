from decimal import Decimal

from django.db.models import Count, Sum
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.commissions.models import CommissionTransaction
from apps.complaints.models import Complaint
from apps.orders.models import Order
from apps.products.models import Product
from apps.sellers.models import SellerProfile
from apps.shipping.models import Shipment
from core.permissions import IsManagerOrAdmin


class DashboardOverviewView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="Manager dashboard overview metrics")
    def get(self, request):
        revenue = CommissionTransaction.objects.aggregate(
            total_sales=Sum("sale_amount"),
            total_commission=Sum("commission_amount"),
        )
        return Response(
            {
                "total_users": User.objects.count(),
                "total_sellers": SellerProfile.objects.count(),
                "pending_sellers": SellerProfile.objects.filter(
                    seller_status=SellerProfile.Status.PENDING
                ).count(),
                "pending_products": Product.objects.filter(
                    status=Product.Status.PENDING_REVIEW
                ).count(),
                "published_products": Product.objects.filter(
                    status=Product.Status.PUBLISHED
                ).count(),
                "total_orders": Order.objects.count(),
                "active_shipments": Shipment.objects.exclude(
                    shipment_status__in=[Shipment.Status.DELIVERED, Shipment.Status.FAILED]
                ).count(),
                "open_complaints": Complaint.objects.filter(
                    status=Complaint.Status.OPEN
                ).count(),
                "total_sales": revenue["total_sales"] or Decimal("0.00"),
                "platform_commission": revenue["total_commission"] or Decimal("0.00"),
            }
        )


class SalesReportView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="Order sales summary report")
    def get(self, request):
        by_status = list(
            Order.objects.values("order_status")
            .annotate(count=Count("id"), total=Sum("grand_total"))
            .order_by("order_status")
        )
        return Response({"orders_by_status": by_status})


class SellerPerformanceReportView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="Top seller performance summary")
    def get(self, request):
        rows = list(
            SellerProfile.objects.values("id", "shop_name", "seller_status")
            .annotate(
                product_count=Count("products", distinct=True),
                order_count=Count("seller_orders", distinct=True),
                gross_sales=Sum("seller_orders__subtotal"),
            )
            .order_by("-gross_sales")[:20]
        )
        return Response({"sellers": rows})
