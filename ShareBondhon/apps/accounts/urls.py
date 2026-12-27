"""URL routes for accounts authentication, OTP, and profile APIs."""

from django.urls import path

from apps.accounts.views import (
    ChangePasswordView,
    GoogleAuthView,
    LoginView,
    LogoutView,
    MeProfileView,
    MyVerificationsListView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    PasswordResetVerifyOTPView,
    RefreshTokenView,
    RegisterCustomerView,
    RegisterSellerView,
    ResendOTPView,
    SetPasswordView,
    VerifyEmailOTPView,
)

app_name = "accounts"

urlpatterns = [
    path("register/", RegisterCustomerView.as_view(), name="register"),
    path("register/customer/", RegisterCustomerView.as_view(), name="register-customer"),
    path("register/seller/", RegisterSellerView.as_view(), name="register-seller"),
    path("google/", GoogleAuthView.as_view(), name="google-auth"),
    path("email/verify/", VerifyEmailOTPView.as_view(), name="email-verify"),
    path("email/resend-otp/", ResendOTPView.as_view(), name="email-resend-otp"),
    path("login/", LoginView.as_view(), name="login"),
    path("token/refresh/", RefreshTokenView.as_view(), name="token-refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", MeProfileView.as_view(), name="me"),
    path("profile/", MeProfileView.as_view(), name="profile"),
    path("verifications/", MyVerificationsListView.as_view(), name="verifications"),
    path("password/change/", ChangePasswordView.as_view(), name="password-change"),
    path("password/set/", SetPasswordView.as_view(), name="password-set"),
    path("password/reset/", PasswordResetRequestView.as_view(), name="password-reset-request"),
    path(
        "password/reset/verify-otp/",
        PasswordResetVerifyOTPView.as_view(),
        name="password-reset-verify",
    ),
    path(
        "password/reset/confirm/",
        PasswordResetConfirmView.as_view(),
        name="password-reset-confirm",
    ),
]
