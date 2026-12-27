from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Count, ProtectedError, Q, Sum
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.audit_logs.models import AuditLog
from apps.commissions.models import CommissionTransaction
from apps.complaints.models import Complaint
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.products.models import Product
from apps.reviews.models import Review
from apps.sellers.models import SellerProfile
from apps.shipping.models import Shipment
from core.permissions import IsManagerOrAdmin


def _money(val) -> Decimal:
    return (Decimal(val) if val is not None else Decimal("0.00")).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


class DashboardOverviewView(APIView):
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="Manager dashboard overview metrics")
    def get(self, request):
        from apps.payments.models import Payment, Refund
        from apps.wallets.models import SellerPayout, SellerWallet

        active_comm = CommissionTransaction.objects.exclude(
            status=CommissionTransaction.Status.REVERSED
        ).aggregate(
            total_sales=Sum("sale_amount"),
            total_commission=Sum("commission_amount"),
            total_seller_earnings=Sum("seller_earning"),
        )
        # Earned/Recognized platform commission:
        # - Online PAID orders add to Platform Commission immediately.
        # - COD / Unpaid orders ONLY add once shipping is DELIVERED (status=SETTLED).
        earned_comm = CommissionTransaction.objects.exclude(
            status=CommissionTransaction.Status.REVERSED
        ).filter(
            Q(status=CommissionTransaction.Status.SETTLED)
            | Q(order_item__seller_order__order__payment_status="PAID")
        ).aggregate(
            sales=Sum("sale_amount"),
            commission=Sum("commission_amount"),
            earnings=Sum("seller_earning"),
        )
        settled_comm = CommissionTransaction.objects.filter(
            status=CommissionTransaction.Status.SETTLED
        ).aggregate(
            sales=Sum("sale_amount"),
            commission=Sum("commission_amount"),
            earnings=Sum("seller_earning"),
        )
        pending_comm = CommissionTransaction.objects.filter(
            status=CommissionTransaction.Status.PENDING
        ).exclude(
            order_item__seller_order__order__payment_status="PAID"
        ).aggregate(
            sales=Sum("sale_amount"),
            commission=Sum("commission_amount"),
            earnings=Sum("seller_earning"),
        )
        wallet_totals = SellerWallet.objects.aggregate(
            available=Sum("available_balance"),
            pending=Sum("pending_balance"),
        )
        paid_payments = Payment.objects.filter(status=Payment.Status.PAID).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        pending_payments = Payment.objects.filter(status=Payment.Status.PENDING).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        refunded_total = Refund.objects.filter(status__in=[Refund.Status.APPROVED, Refund.Status.COMPLETED]).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        payouts_pending = SellerPayout.objects.filter(status__in=[SellerPayout.Status.PENDING, SellerPayout.Status.APPROVED]).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        payouts_paid = SellerPayout.objects.filter(status=SellerPayout.Status.PAID).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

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
                "total_sales": _money(active_comm["total_sales"]),
                # Recognized commission = PAID online orders + DELIVERED COD orders
                "platform_commission": _money(earned_comm["commission"]),
                "total_seller_earnings": _money(active_comm["total_seller_earnings"]),
                "settled_commission": _money(settled_comm["commission"]),
                "pending_commission": _money(pending_comm["commission"]),
                "settled_seller_earnings": _money(settled_comm["earnings"]),
                "pending_seller_earnings": _money(pending_comm["earnings"]),
                "total_paid_payments": _money(paid_payments),
                "total_pending_payments": _money(pending_payments),
                "total_refunded": _money(refunded_total),
                "total_wallet_available": _money(wallet_totals["available"]),
                "total_wallet_pending": _money(wallet_totals["pending"]),
                "total_payouts_pending": _money(payouts_pending),
                "total_payouts_paid": _money(payouts_paid),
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

    @extend_schema(tags=["Dashboard"], summary="Top seller performance summary (excludes cancelled)")
    def get(self, request):
        active_filter = ~Q(seller_orders__status=Order.OrderStatus.CANCELLED)
        rows = list(
            SellerProfile.objects.values("id", "shop_name", "seller_status")
            .annotate(
                product_count=Count("products", distinct=True),
                order_count=Count("seller_orders", filter=active_filter, distinct=True),
                gross_sales=Sum("seller_orders__subtotal", filter=active_filter),
                net_earning=Sum("seller_orders__seller_earning", filter=active_filter),
            )
            .order_by("-gross_sales")[:20]
        )
        return Response({"sellers": rows})


class ManagerUserListView(APIView):
    """Searchable list of all platform users with role, order, and spend summaries."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="List all users with summary stats (manager/admin)")
    def get(self, request):
        qs = (
            User.objects.select_related("customer_profile", "seller_profile", "manager_profile", "admin_profile")
            .order_by("-created_at")
        )
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(email__icontains=q)
                | Q(username__icontains=q)
                | Q(customer_profile__full_name__icontains=q)
                | Q(customer_profile__phone__icontains=q)
                | Q(seller_profile__shop_name__icontains=q)
            )
        role_filter = (request.query_params.get("role") or "").strip().upper()
        if role_filter == "CUSTOMER":
            qs = qs.filter(customer_profile__isnull=False)
        elif role_filter == "SELLER":
            qs = qs.filter(seller_profile__isnull=False)
        elif role_filter == "MANAGER":
            qs = qs.filter(manager_profile__isnull=False)
        elif role_filter == "ADMIN":
            qs = qs.filter(admin_profile__isnull=False)

        results = []
        for u in qs[:100]:
            cp = getattr(u, "customer_profile", None)
            sp = getattr(u, "seller_profile", None)
            order_stats = (
                Order.objects.filter(customer=cp).aggregate(
                    count=Count("id"), total=Sum("grand_total")
                )
                if cp
                else {"count": 0, "total": None}
            )
            roles = []
            if cp:
                roles.append("CUSTOMER")
            if sp:
                roles.append("SELLER")
            if hasattr(u, "manager_profile"):
                roles.append("MANAGER")
            if hasattr(u, "admin_profile"):
                roles.append("ADMIN")
            results.append(
                {
                    "id": str(u.id),
                    "email": u.email,
                    "username": u.username,
                    "full_name": (cp.full_name if cp else "") or u.username,
                    "phone": cp.phone if cp else "",
                    "roles": roles,
                    "is_verified": u.is_verified,
                    "is_active": u.is_active,
                    "order_count": order_stats["count"] or 0,
                    "total_spent": str(order_stats["total"] or Decimal("0.00")),
                    "seller_id": str(sp.id) if sp else None,
                    "seller_shop_name": sp.shop_name if sp else None,
                    "seller_status": sp.seller_status if sp else None,
                    "created_at": u.created_at,
                }
            )
        return Response({"count": len(results), "results": results})


class ManagerUserDetailView(APIView):
    """Complete individual user dossier for manager inspection."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="Get full individual user details (manager/admin)")
    def get(self, request, pk):
        u = (
            User.objects.select_related("customer_profile", "seller_profile", "manager_profile", "admin_profile")
            .prefetch_related("addresses")
            .filter(pk=pk)
            .first()
        )
        if not u:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        cp = getattr(u, "customer_profile", None)
        sp = getattr(u, "seller_profile", None)
        roles = []
        if cp:
            roles.append("CUSTOMER")
        if sp:
            roles.append("SELLER")
        if hasattr(u, "manager_profile"):
            roles.append("MANAGER")
        if hasattr(u, "admin_profile"):
            roles.append("ADMIN")

        addresses = [
            {
                "id": str(a.id),
                "full_name": a.full_name,
                "phone": a.phone,
                "division": a.division,
                "district": a.district,
                "area": a.area,
                "street_address": a.street_address,
                "postal_code": a.postal_code,
                "address_type": a.address_type,
                "is_default": a.is_default,
            }
            for a in u.addresses.all()
        ]

        orders_qs = Order.objects.filter(customer=cp).order_by("-created_at") if cp else Order.objects.none()
        order_agg = orders_qs.aggregate(total_spent=Sum("grand_total"), total_orders=Count("id"))
        orders = [
            {
                "id": str(o.id),
                "order_number": o.order_number,
                "subtotal": str(o.subtotal),
                "shipping_total": str(o.shipping_total),
                "grand_total": str(o.grand_total),
                "order_status": o.order_status,
                "payment_status": o.payment_status,
                "created_at": o.created_at,
            }
            for o in orders_qs[:25]
        ]

        payments_qs = (
            Payment.objects.select_related("order")
            .prefetch_related("transactions")
            .filter(order__customer=cp)
            .order_by("-created_at")
            if cp
            else Payment.objects.none()
        )
        paid_agg = payments_qs.filter(status=Payment.Status.PAID).aggregate(total=Sum("amount"))
        payments = [
            {
                "id": str(p.id),
                "order_id": str(p.order_id),
                "order_number": p.order.order_number,
                "payment_method": p.payment_method,
                "amount": str(p.amount),
                "status": p.status,
                "paid_at": p.paid_at,
                "created_at": p.created_at,
                "latest_tx_id": (
                    p.transactions.first().provider_transaction_id
                    if p.transactions.first()
                    else None
                ),
            }
            for p in payments_qs[:25]
        ]

        complaints_qs = Complaint.objects.filter(
            Q(reporter=u) | Q(against_user=u)
        ).order_by("-created_at")[:20]
        complaints = [
            {
                "id": str(c.id),
                "complaint_type": c.complaint_type,
                "role": "FILED" if c.reporter_id == u.id else "RECEIVED",
                "status": c.status,
                "description": c.description,
                "resolution": c.resolution,
                "created_at": c.created_at,
            }
            for c in complaints_qs
        ]

        reviews_qs = (
            Review.objects.select_related("product").filter(customer=cp).order_by("-created_at")[:15]
            if cp
            else Review.objects.none()
        )
        reviews = [
            {
                "id": str(r.id),
                "product_id": str(r.product_id),
                "product_title": r.product.title,
                "rating": r.rating,
                "comment": r.comment,
                "created_at": r.created_at,
            }
            for r in reviews_qs
        ]

        seller_summary = None
        if sp:
            wallet = getattr(sp, "wallet", None)
            seller_summary = {
                "id": str(sp.id),
                "shop_name": sp.shop_name,
                "business_type": sp.business_type,
                "seller_status": sp.seller_status,
                "product_count": sp.products.count(),
                "order_count": sp.seller_orders.count(),
                "available_balance": str(wallet.available_balance if wallet else Decimal("0.00")),
                "pending_balance": str(wallet.pending_balance if wallet else Decimal("0.00")),
            }

        return Response(
            {
                "id": str(u.id),
                "email": u.email,
                "username": u.username,
                "full_name": (cp.full_name if cp else "") or u.username,
                "phone": cp.phone if cp else "",
                "roles": roles,
                "is_verified": u.is_verified,
                "is_active": u.is_active,
                "last_login": u.last_login,
                "created_at": u.created_at,
                "stats": {
                    "total_orders": order_agg["total_orders"] or 0,
                    "total_spent": str(order_agg["total_spent"] or Decimal("0.00")),
                    "total_paid": str(paid_agg["total"] or Decimal("0.00")),
                    "total_complaints": len(complaints),
                    "total_reviews": len(reviews),
                },
                "seller_summary": seller_summary,
                "addresses": addresses,
                "orders": orders,
                "payments": payments,
                "complaints": complaints,
                "reviews": reviews,
            }
        )


class ManagerUserDeleteView(APIView):
    """Permanently delete a user account (guarded by self/superuser check & ProtectedError)."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Dashboard"], summary="Delete a user account (manager/admin)")
    def delete(self, request, pk):
        target = User.objects.filter(pk=pk).first()
        if not target:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        if target.pk == request.user.pk:
            return Response(
                {"detail": "You cannot delete your own logged-in account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if target.is_superuser and not request.user.is_superuser:
            return Response(
                {"detail": "Only a superuser can delete a superuser account."},
                status=status.HTTP_403_FORBIDDEN,
            )
        snapshot = {"email": target.email, "username": target.username}
        try:
            target.delete()
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This user has linked orders, payments, or seller records and cannot be "
                        "hard-deleted. Deactivate or suspend them instead."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        AuditLog.objects.create(
            actor=request.user,
            action="USER_DELETED",
            target_type="User",
            target_id=str(pk),
            old_values=snapshot,
        )
        return Response({"message": "User deleted permanently."}, status=status.HTTP_200_OK)
