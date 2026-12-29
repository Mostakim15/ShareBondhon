from django.urls import path

from apps.notifications.chat_views import (
    ChatThreadListCreateView,
    ChatThreadMessagesView,
)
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
    path("chat/threads/", ChatThreadListCreateView.as_view(), name="chat-threads"),
    path("chat/threads/<uuid:pk>/messages/", ChatThreadMessagesView.as_view(), name="chat-messages"),
    path("<uuid:pk>/read/", MarkNotificationReadView.as_view(), name="mark-read"),
]
