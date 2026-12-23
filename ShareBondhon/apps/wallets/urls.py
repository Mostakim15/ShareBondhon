from django.urls import path

from apps.wallets.views import (
    MyWalletView,
    PayoutHistoryView,
    PayoutRequestView,
    WalletTransactionListView,
)

app_name = "wallets"

urlpatterns = [
    path("my-wallet/", MyWalletView.as_view(), name="my-wallet"),
    path("transactions/", WalletTransactionListView.as_view(), name="transactions"),
    path("payout-request/", PayoutRequestView.as_view(), name="payout-request"),
    path("payout-history/", PayoutHistoryView.as_view(), name="payout-history"),
]
