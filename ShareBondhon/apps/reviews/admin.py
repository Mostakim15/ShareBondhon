from apps.reviews.models import Review, SellerReview
from core.admin import admin_site

admin_site.register(Review)
admin_site.register(SellerReview)
