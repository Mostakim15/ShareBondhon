from django.urls import path

from apps.commissions.views import (
    CommissionHistoryView,
    CommissionRateListCreateView,
    CommissionReportView,
    MySellerEarningsView,
)

app_name = "commissions"

urlpatterns = [
    path("", CommissionRateListCreateView.as_view(), name="rates"),
    path("my-earnings/", MySellerEarningsView.as_view(), name="my-earnings"),
    path("history/", CommissionHistoryView.as_view(), name="history"),
    path("reports/", CommissionReportView.as_view(), name="reports"),
]
