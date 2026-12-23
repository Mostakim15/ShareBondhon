from apps.commissions.models import CommissionRate, CommissionTransaction
from core.admin import admin_site

admin_site.register(CommissionRate)
admin_site.register(CommissionTransaction)
