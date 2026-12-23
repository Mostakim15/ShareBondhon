from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.wallets.models import FinancialTransaction, SellerPayout, SellerWallet
from apps.wallets.serializers import (
    FinancialTransactionSerializer,
    SellerPayoutSerializer,
    SellerWalletSerializer,
)
from apps.wallets.services import request_payout
from core.permissions import IsApprovedSeller, IsSeller


class MyWalletView(APIView):
    permission_classes = [IsSeller]

    @extend_schema(tags=["Wallets"], summary="Get seller wallet balance", responses={200: SellerWalletSerializer})
    def get(self, request):
        wallet, _ = SellerWallet.objects.get_or_create(seller=request.user.seller_profile)
        return Response(SellerWalletSerializer(wallet).data)


class WalletTransactionListView(generics.ListAPIView):
    serializer_class = FinancialTransactionSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return FinancialTransaction.objects.filter(wallet__seller=self.request.user.seller_profile)


class PayoutRequestView(APIView):
    permission_classes = [IsApprovedSeller]

    @extend_schema(
        tags=["Wallets"],
        summary="Request a seller payout withdrawal",
        request=SellerPayoutSerializer,
        responses={201: SellerPayoutSerializer},
    )
    def post(self, request):
        serializer = SellerPayoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payout = request_payout(
            seller=request.user.seller_profile,
            amount=serializer.validated_data["amount"],
            payment_method=serializer.validated_data["payment_method"],
            account_reference=serializer.validated_data.get("account_reference", ""),
        )
        return Response(SellerPayoutSerializer(payout).data, status=status.HTTP_201_CREATED)


class PayoutHistoryView(generics.ListAPIView):
    serializer_class = SellerPayoutSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return SellerPayout.objects.filter(seller=self.request.user.seller_profile)
