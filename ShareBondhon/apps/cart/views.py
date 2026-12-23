from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.cart.models import Cart, CartItem
from apps.cart.serializers import CartItemSerializer, CartSerializer
from core.permissions import IsCustomer


def _get_cart(user) -> Cart:
    cart, _ = Cart.objects.get_or_create(customer=user.customer_profile)
    return cart


class CartDetailView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(tags=["Cart"], summary="View current customer cart", responses={200: CartSerializer})
    def get(self, request):
        cart = (
            Cart.objects.prefetch_related("items__product__seller", "items__product__inventory")
            .filter(customer=request.user.customer_profile)
            .first()
        )
        if not cart:
            cart = _get_cart(request.user)
        return Response(CartSerializer(cart).data)


class CartItemCreateView(APIView):
    permission_classes = [IsCustomer]

    @extend_schema(
        tags=["Cart"],
        summary="Add item to cart",
        request=CartItemSerializer,
        responses={201: CartItemSerializer},
    )
    def post(self, request):
        cart = _get_cart(request.user)
        product_id = request.data.get("product")
        existing = CartItem.objects.filter(cart=cart, product_id=product_id).first()
        if existing:
            new_qty = existing.quantity + int(request.data.get("quantity", 1))
            serializer = CartItemSerializer(existing, data={"quantity": new_qty}, partial=True)
            serializer.is_valid(raise_exception=True)
            item = serializer.save()
            return Response(CartItemSerializer(item).data, status=status.HTTP_200_OK)

        serializer = CartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save(cart=cart)
        return Response(CartItemSerializer(item).data, status=status.HTTP_201_CREATED)


class CartItemUpdateDeleteView(APIView):
    permission_classes = [IsCustomer]

    def _get_item(self, user, pk):
        return CartItem.objects.select_related("product", "product__inventory").filter(
            pk=pk, cart__customer=user.customer_profile
        ).first()

    @extend_schema(tags=["Cart"], summary="Update cart item quantity", request=CartItemSerializer)
    def patch(self, request, pk):
        item = self._get_item(request.user, pk)
        if not item:
            return Response({"detail": "Cart item not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = CartItemSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    @extend_schema(tags=["Cart"], summary="Remove item from cart")
    def delete(self, request, pk):
        item = self._get_item(request.user, pk)
        if not item:
            return Response({"detail": "Cart item not found."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
