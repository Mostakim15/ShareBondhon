from django.urls import path

from apps.wallets.views import (
    ManagerPayoutDecisionView,
    ManagerPayoutListView,
    MyWalletView,
    PayoutDetailUpdateView,
    PayoutHistoryView,
    PayoutRequestView,
    PayoutSendOTPView,
    SellerPaymentMethodDetailView,
    SellerPaymentMethodListCreateView,
    WalletTransactionListView,
)

app_name = "wallets"

urlpatterns = [
    path("my-wallet/", MyWalletView.as_view(), name="my-wallet"),
    path("transactions/", WalletTransactionListView.as_view(), name="transactions"),
    path("payment-methods/", SellerPaymentMethodListCreateView.as_view(), name="payment-methods"),
    path("payment-methods/<uuid:pk>/", SellerPaymentMethodDetailView.as_view(), name="payment-method-detail"),
    path("payout-request/send-otp/", PayoutSendOTPView.as_view(), name="payout-send-otp"),
    path("payout-request/", PayoutRequestView.as_view(), name="payout-request"),
    path("payout-history/", PayoutHistoryView.as_view(), name="payout-history"),
    path("payouts/<uuid:pk>/", PayoutDetailUpdateView.as_view(), name="payout-detail-update"),
    path("manage/payouts/", ManagerPayoutListView.as_view(), name="manage-payouts"),
    path("manage/payouts/<uuid:pk>/", ManagerPayoutDecisionView.as_view(), name="manage-payout-decision"),
]
