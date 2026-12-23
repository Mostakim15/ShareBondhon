from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.cart.models import Cart, CartItem
from apps.wishlist.models import Wishlist, WishlistItem
from apps.wishlist.serializers import WishlistItemSerializer, WishlistSerializer
from core.permissions import IsCustomer


def _default_wishlist(user) -> Wishlist:
    wishlist, _ = Wishlist.objects.get_or_create(
        customer=user.customer_profile,
        name="My Wishlist",
    )
    return wishlist


class WishlistView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(tags=["Wishlist"], summary="Get customer's default wishlist")
    def get(self, request):
        wishlist = _default_wishlist(request.user)
        return Response(WishlistSerializer(wishlist).data)


class WishlistItemCreateView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(
        tags=["Wishlist"],
        summary="Add product to wishlist",
        request=WishlistItemSerializer,
        responses={201: WishlistItemSerializer},
    )
    def post(self, request):
        wishlist = _default_wishlist(request.user)
        serializer = WishlistItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item, _ = WishlistItem.objects.get_or_create(
            wishlist=wishlist,
            product=serializer.validated_data["product"],
        )
        return Response(WishlistItemSerializer(item).data, status=status.HTTP_201_CREATED)


class WishlistItemDeleteView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(tags=["Wishlist"], summary="Remove product from wishlist")
    def delete(self, request, pk):
        item = WishlistItem.objects.filter(
            pk=pk, wishlist__customer=request.user.customer_profile
        ).first()
        if not item:
            return Response({"detail": "Wishlist item not found."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WishlistMoveToCartView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(tags=["Wishlist"], summary="Move wishlist item to cart")
    @transaction.atomic
    def post(self, request, pk):
        item = WishlistItem.objects.select_related("product").filter(
            pk=pk, wishlist__customer=request.user.customer_profile
        ).first()
        if not item:
            return Response({"detail": "Wishlist item not found."}, status=status.HTTP_404_NOT_FOUND)
        cart, _ = Cart.objects.get_or_create(customer=request.user.customer_profile)
        cart_item, created = CartItem.objects.get_or_create(
            cart=cart,
            product=item.product,
            defaults={"quantity": 1},
        )
        if not created:
            cart_item.quantity += 1
            cart_item.save(update_fields=["quantity"])
        item.delete()
        return Response({"message": "Moved to cart."})
