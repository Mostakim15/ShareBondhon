from apps.payments.models import Payment, PaymentTransaction, Refund
from core.admin import admin_site

admin_site.register(Payment)
admin_site.register(PaymentTransaction)
admin_site.register(Refund)
