"""Lightweight REST-based Customer <-> Seller direct chat endpoints."""

from django.db.models import Count, Q
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.models import ChatMessage, ChatThread
from apps.orders.models import Order
from apps.products.models import Product
from apps.sellers.models import SellerProfile
from core.permissions import IsVerifiedActive


class ChatMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()

    class Meta:
        model = ChatMessage
        fields = ["id", "sender", "sender_name", "is_mine", "body", "is_read", "created_at"]
        read_only_fields = fields

    def get_sender_name(self, obj) -> str:
        cp = getattr(obj.sender, "customer_profile", None)
        if cp and cp.full_name:
            return cp.full_name
        return obj.sender.username or obj.sender.email

    def get_is_mine(self, obj) -> bool:
        req = self.context.get("request")
        return bool(req and obj.sender_id == req.user.id)


class ChatThreadSerializer(serializers.ModelSerializer):
    shop_name = serializers.CharField(source="seller.shop_name", read_only=True)
    seller_user_id = serializers.UUIDField(source="seller.user_id", read_only=True)
    customer_name = serializers.SerializerMethodField()
    product_title = serializers.CharField(source="product.title", read_only=True, default="")
    order_number = serializers.CharField(source="order.order_number", read_only=True, default="")
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = ChatThread
        fields = [
            "id",
            "customer",
            "customer_name",
            "seller",
            "seller_user_id",
            "shop_name",
            "product",
            "product_title",
            "order",
            "order_number",
            "last_message",
            "unread_count",
            "updated_at",
        ]
        read_only_fields = fields

    def get_customer_name(self, obj) -> str:
        cp = getattr(obj.customer, "customer_profile", None)
        return cp.full_name if cp and cp.full_name else obj.customer.username

    def get_last_message(self, obj):
        last = obj.messages.order_by("-created_at").first()
        if not last:
            return None
        return {
            "body": last.body[:120],
            "sender_id": str(last.sender_id),
            "created_at": last.created_at,
        }


def _user_threads_qs(user):
    q = Q(customer=user)
    if hasattr(user, "seller_profile"):
        q |= Q(seller=user.seller_profile)
    return (
        ChatThread.objects.select_related("customer", "seller", "product", "order")
        .filter(q)
        .annotate(
            unread_count=Count(
                "messages",
                filter=Q(messages__is_read=False) & ~Q(messages__sender=user),
            )
        )
        .order_by("-updated_at")
    )


class ChatThreadListCreateView(APIView):
    permission_classes = [IsVerifiedActive]

    @extend_schema(tags=["Notifications"], summary="List customer/seller direct chat threads")
    def get(self, request):
        qs = _user_threads_qs(request.user)
        return Response({"results": ChatThreadSerializer(qs, many=True).data})

    @extend_schema(tags=["Notifications"], summary="Start or open a direct chat thread with a seller")
    def post(self, request):
        seller_id = request.data.get("seller_id")
        product_id = request.data.get("product_id")
        order_id = request.data.get("order_id")

        product = Product.objects.select_related("seller").filter(pk=product_id).first() if product_id else None
        order = Order.objects.filter(pk=order_id).first() if order_id else None

        seller = SellerProfile.objects.filter(pk=seller_id).first() if seller_id else (product.seller if product else None)
        if not seller:
            return Response({"detail": "Seller not found."}, status=status.HTTP_404_NOT_FOUND)
        if seller.user_id == request.user.id:
            return Response({"detail": "You cannot start a chat with your own shop."}, status=status.HTTP_400_BAD_REQUEST)

        thread = (
            ChatThread.objects.filter(
                customer=request.user,
                seller=seller,
                product=product,
                order=order,
            ).first()
            or ChatThread.objects.filter(customer=request.user, seller=seller).first()
        )
        if not thread:
            thread = ChatThread.objects.create(
                customer=request.user,
                seller=seller,
                product=product,
                order=order,
            )
        else:
            updates = []
            if product and not thread.product_id:
                thread.product = product
                updates.append("product")
            if order and not thread.order_id:
                thread.order = order
                updates.append("order")
            if updates:
                thread.save(update_fields=updates + ["updated_at"])

        return Response(ChatThreadSerializer(thread).data, status=status.HTTP_200_OK)


class ChatThreadMessagesView(APIView):
    permission_classes = [IsVerifiedActive]

    def _get_thread(self, user, pk):
        return _user_threads_qs(user).filter(pk=pk).first()

    @extend_schema(tags=["Notifications"], summary="Fetch messages in a chat thread (marks incoming read)")
    def get(self, request, pk):
        thread = self._get_thread(request.user, pk)
        if not thread:
            return Response({"detail": "Conversation not found."}, status=status.HTTP_404_NOT_FOUND)
        ChatMessage.objects.filter(thread=thread, is_read=False).exclude(sender=request.user).update(is_read=True)
        msgs = thread.messages.select_related("sender__customer_profile").all()[:200]
        return Response(
            {
                "thread": ChatThreadSerializer(thread).data,
                "results": ChatMessageSerializer(msgs, many=True, context={"request": request}).data,
            }
        )

    @extend_schema(tags=["Notifications"], summary="Send a message in a chat thread")
    def post(self, request, pk):
        thread = self._get_thread(request.user, pk)
        if not thread:
            return Response({"detail": "Conversation not found."}, status=status.HTTP_404_NOT_FOUND)
        body = str(request.data.get("body") or "").strip()
        if not body:
            return Response({"body": "Message cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)
        if len(body) > 2000:
            return Response({"body": "Message must be 2000 characters or fewer."}, status=status.HTTP_400_BAD_REQUEST)
        msg = ChatMessage.objects.create(thread=thread, sender=request.user, body=body)
        thread.updated_at = timezone.now()
        thread.save(update_fields=["updated_at"])
        return Response(
            ChatMessageSerializer(msg, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )
