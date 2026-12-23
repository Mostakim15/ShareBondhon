from django.urls import path

from apps.sellers.views import (
    ManagerApproveSellerView,
    ManagerRejectSellerView,
    ManagerSellerDetailView,
    ManagerSellerListView,
    ManagerSuspendSellerView,
    SellerApplyView,
    SellerDocumentListCreateView,
    SellerMeView,
    SellerMyHistoryView,
    SellerVerificationListCreateView,
)

app_name = "sellers"

urlpatterns = [
    path("apply/", SellerApplyView.as_view(), name="apply"),
    path("me/", SellerMeView.as_view(), name="me"),
    path("documents/", SellerDocumentListCreateView.as_view(), name="documents"),
    path("verifications/", SellerVerificationListCreateView.as_view(), name="verifications"),
    path("history/", SellerMyHistoryView.as_view(), name="history"),
    path("manage/", ManagerSellerListView.as_view(), name="manage-list"),
    path("manage/<uuid:pk>/", ManagerSellerDetailView.as_view(), name="manage-detail"),
    path("manage/<uuid:pk>/approve/", ManagerApproveSellerView.as_view(), name="manage-approve"),
    path("manage/<uuid:pk>/reject/", ManagerRejectSellerView.as_view(), name="manage-reject"),
    path("manage/<uuid:pk>/suspend/", ManagerSuspendSellerView.as_view(), name="manage-suspend"),
]
