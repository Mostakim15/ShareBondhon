from apps.notifications.models import Notification, NotificationPreference
from core.admin import admin_site

admin_site.register(Notification)
admin_site.register(NotificationPreference)
