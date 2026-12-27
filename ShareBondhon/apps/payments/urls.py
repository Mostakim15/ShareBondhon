from django.urls import path

from apps.payments.views import (
    CustomerRefundRequestCreateView,
    CustomerRefundRequestListView,
    ManagerPaymentDeleteView,
    ManagerRefundRequestDecisionView,
    ManagerRefundRequestListView,
    PaymentDetailView,
    PaymentHistoryView,
    PaymentInitiateView,
    PaymentVerifyView,
    RefundCreateView,
    SSLCommerzCancelView,
    SSLCommerzFailView,
    SSLCommerzIPNView,
    SSLCommerzInitView,
    SSLCommerzSuccessView,
)

app_name = "payments"

urlpatterns = [
    path("initiate/", PaymentInitiateView.as_view(), name="initiate"),
    path("sslcommerz/init/", SSLCommerzInitView.as_view(), name="sslcommerz-init"),
    path("sslcommerz/success/", SSLCommerzSuccessView.as_view(), name="sslcommerz-success"),
    path("sslcommerz/fail/", SSLCommerzFailView.as_view(), name="sslcommerz-fail"),
    path("sslcommerz/cancel/", SSLCommerzCancelView.as_view(), name="sslcommerz-cancel"),
    path("sslcommerz/ipn/", SSLCommerzIPNView.as_view(), name="sslcommerz-ipn"),
    path("verify/", PaymentVerifyView.as_view(), name="verify"),
    path("history/", PaymentHistoryView.as_view(), name="history"),
    path("refund-requests/", CustomerRefundRequestCreateView.as_view(), name="refund-request-create"),
    path("refund-requests/my/", CustomerRefundRequestListView.as_view(), name="refund-request-my"),
    path("manage/refund-requests/", ManagerRefundRequestListView.as_view(), name="manage-refund-requests"),
    path("manage/refund-requests/<uuid:pk>/", ManagerRefundRequestDecisionView.as_view(), name="manage-refund-decision"),
    path("<uuid:pk>/", PaymentDetailView.as_view(), name="detail"),
    path("<uuid:pk>/refund/", RefundCreateView.as_view(), name="refund"),
    path("<uuid:pk>/delete/", ManagerPaymentDeleteView.as_view(), name="delete"),
]
