from django.urls import path

from apps.complaints.views import (
    ComplaintCreateView,
    ManagerComplaintListView,
    ManagerResolveComplaintView,
    MyComplaintsListView,
)

app_name = "complaints"

urlpatterns = [
    path("", ComplaintCreateView.as_view(), name="create"),
    path("my-complaints/", MyComplaintsListView.as_view(), name="my-complaints"),
    path("manage/", ManagerComplaintListView.as_view(), name="manage-list"),
    path("manage/<uuid:pk>/resolve/", ManagerResolveComplaintView.as_view(), name="manage-resolve"),
]
