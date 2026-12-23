from django.urls import path

from apps.dashboard.views import (
    DashboardOverviewView,
    SalesReportView,
    SellerPerformanceReportView,
)

app_name = "dashboard"

urlpatterns = [
    path("", DashboardOverviewView.as_view(), name="overview"),
    path("reports/sales/", SalesReportView.as_view(), name="reports-sales"),
    path("reports/sellers/", SellerPerformanceReportView.as_view(), name="reports-sellers"),
]
