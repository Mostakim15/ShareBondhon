from apps.wishlist.models import Wishlist, WishlistItem
from core.admin import admin_site

admin_site.register(Wishlist)
admin_site.register(WishlistItem)
