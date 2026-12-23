from apps.wallets.models import FinancialTransaction, SellerPayout, SellerWallet
from core.admin import admin_site

admin_site.register(SellerWallet)
admin_site.register(SellerPayout)
admin_site.register(FinancialTransaction)
