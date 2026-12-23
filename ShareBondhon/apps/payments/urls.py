from django.urls import path

from apps.payments.views import (
    PaymentDetailView,
    PaymentHistoryView,
    PaymentInitiateView,
    PaymentVerifyView,
    RefundCreateView,
)

app_name = "payments"

urlpatterns = [
    path("initiate/", PaymentInitiateView.as_view(), name="initiate"),
    path("verify/", PaymentVerifyView.as_view(), name="verify"),
    path("history/", PaymentHistoryView.as_view(), name="history"),
    path("<uuid:pk>/", PaymentDetailView.as_view(), name="detail"),
    path("<uuid:pk>/refund/", RefundCreateView.as_view(), name="refund"),
]
