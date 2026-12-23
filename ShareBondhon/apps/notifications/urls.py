from django.urls import path

from apps.notifications.views import (
    MarkAllNotificationsReadView,
    MarkNotificationReadView,
    NotificationListView,
    NotificationPreferenceView,
)

app_name = "notifications"

urlpatterns = [
    path("", NotificationListView.as_view(), name="list"),
    path("read-all/", MarkAllNotificationsReadView.as_view(), name="read-all"),
    path("preferences/", NotificationPreferenceView.as_view(), name="preferences"),
    path("<uuid:pk>/read/", MarkNotificationReadView.as_view(), name="mark-read"),
]
