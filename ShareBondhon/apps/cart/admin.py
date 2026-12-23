from apps.cart.models import Cart, CartItem
from core.admin import admin_site

admin_site.register(Cart)
admin_site.register(CartItem)
