from django.urls import path

from apps.dashboard.donation_views import (
    DonationCreateView,
    ManagerDonationDecisionView,
    ManagerDonationListView,
    MyDonationListView,
)
from apps.dashboard.offer_views import (
    ManagerOfferBannerDetailView,
    ManagerOfferBannerListCreateView,
    PublicOfferBannerListView,
)
from apps.dashboard.views import (
    DashboardOverviewView,
    ManagerUserDeleteView,
    ManagerUserDetailView,
    ManagerUserListView,
    SalesReportView,
    SellerPerformanceReportView,
)

app_name = "dashboard"

urlpatterns = [
    path("", DashboardOverviewView.as_view(), name="overview"),
    path("offers/", PublicOfferBannerListView.as_view(), name="offers-public"),
    path("donations/", DonationCreateView.as_view(), name="donations-create"),
    path("donations/my/", MyDonationListView.as_view(), name="donations-my"),
    path("manage/donations/", ManagerDonationListView.as_view(), name="manage-donations"),
    path("manage/donations/<uuid:pk>/", ManagerDonationDecisionView.as_view(), name="manage-donations-detail"),
    path("manage/offers/", ManagerOfferBannerListCreateView.as_view(), name="manage-offers"),
    path("manage/offers/<uuid:pk>/", ManagerOfferBannerDetailView.as_view(), name="manage-offers-detail"),
    path("users/", ManagerUserListView.as_view(), name="users-list"),
    path("users/<uuid:pk>/", ManagerUserDetailView.as_view(), name="users-detail"),
    path("users/<uuid:pk>/delete/", ManagerUserDeleteView.as_view(), name="users-delete"),
    path("reports/sales/", SalesReportView.as_view(), name="reports-sales"),
    path("reports/sellers/", SellerPerformanceReportView.as_view(), name="reports-sellers"),
]
