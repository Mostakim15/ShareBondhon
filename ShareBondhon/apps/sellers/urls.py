from django.urls import path

from apps.sellers.views import (
    ManagerApproveSellerView,
    ManagerDeleteSellerView,
    ManagerDocumentDecisionView,
    ManagerRejectSellerView,
    ManagerSellerDetailView,
    ManagerSellerListView,
    ManagerSellerWarningListView,
    ManagerSuspendSellerView,
    ManagerWarnSellerView,
    SellerApplyView,
    SellerAvatarUploadView,
    SellerDocumentListCreateView,
    SellerKYCSubmitView,
    SellerKYCUploadView,
    SellerMeView,
    SellerMyHistoryView,
    SellerMyWarningsView,
    SellerVerificationListCreateView,
)

app_name = "sellers"

urlpatterns = [
    path("apply/", SellerApplyView.as_view(), name="apply"),
    path("me/", SellerMeView.as_view(), name="me"),
    path("me/avatar/", SellerAvatarUploadView.as_view(), name="me-avatar"),
    path("me/kyc-upload/", SellerKYCUploadView.as_view(), name="me-kyc-upload"),
    path("me/kyc-submit/", SellerKYCSubmitView.as_view(), name="me-kyc-submit"),
    path("documents/", SellerDocumentListCreateView.as_view(), name="documents"),
    path("verifications/", SellerVerificationListCreateView.as_view(), name="verifications"),
    path("history/", SellerMyHistoryView.as_view(), name="history"),
    path("warnings/", SellerMyWarningsView.as_view(), name="my-warnings"),
    path("manage/", ManagerSellerListView.as_view(), name="manage-list"),
    path("manage/<uuid:pk>/", ManagerSellerDetailView.as_view(), name="manage-detail"),
    path(
        "manage/<uuid:pk>/documents/<uuid:doc_id>/",
        ManagerDocumentDecisionView.as_view(),
        name="manage-document-decision",
    ),
    path("manage/<uuid:pk>/approve/", ManagerApproveSellerView.as_view(), name="manage-approve"),
    path("manage/<uuid:pk>/reject/", ManagerRejectSellerView.as_view(), name="manage-reject"),
    path("manage/<uuid:pk>/suspend/", ManagerSuspendSellerView.as_view(), name="manage-suspend"),
    path("manage/<uuid:pk>/delete/", ManagerDeleteSellerView.as_view(), name="manage-delete"),
    path("manage/<uuid:pk>/warn/", ManagerWarnSellerView.as_view(), name="manage-warn"),
    path("manage/<uuid:pk>/warnings/", ManagerSellerWarningListView.as_view(), name="manage-warnings"),
]
