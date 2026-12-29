"""Authentication, verification, profile, and password-recovery API views."""

import json
import logging
import re
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.backoff import (
    clear_failures,
    get_client_ip,
    get_retry_after,
    record_failure,
)
from apps.accounts.models import CustomerProfile, EmailOTP, User, UserVerification
from apps.accounts.otp import (
    EmailDeliveryError,
    issue_email_otp,
    resend_email_otp,
    verify_email_otp,
)
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    CustomerRegistrationSerializer,
    EmailSerializer,
    GoogleAuthSerializer,
    LoginSerializer,
    LogoutSerializer,
    OTPVerificationSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetVerifySerializer,
    RefreshTokenRequestSerializer,
    RefreshTokenResponseSerializer,
    SellerRegistrationSerializer,
    SetPasswordSerializer,
    TokenResponseSerializer,
    UserMeSerializer,
    UserVerificationSerializer,
)
from apps.accounts.throttles import (
    LoginRateThrottle,
    OTPRateThrottle,
    PasswordResetRateThrottle,
    RegisterRateThrottle,
)
from core.permissions import IsVerifiedActive
from core.responses import COMMON_ERROR_RESPONSES, MessageResponseSerializer

logger = logging.getLogger(__name__)

GENERIC_OTP_MESSAGE = "If the account is eligible, a verification code has been sent."
GENERIC_RESET_MESSAGE = (
    "If an account exists for this email, password reset instructions have been sent."
)


def build_token_response(user: User) -> dict:
    """Issue JWTs with multi-role claims."""
    refresh = RefreshToken.for_user(user)
    roles = user.roles
    refresh["roles"] = roles
    refresh["username"] = user.username
    refresh["email"] = user.email

    payload = {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "roles": roles,
    }
    seller = getattr(user, "seller_profile", None)
    if seller is not None:
        payload["seller_status"] = seller.seller_status
    return payload


class RegisterCustomerView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [RegisterRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Register a customer",
        request=CustomerRegistrationSerializer,
        responses={201: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = CustomerRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        try:
            issue_email_otp(user, EmailOTP.Purpose.REGISTER)
        except EmailDeliveryError:
            logger.exception("Unable to deliver registration OTP for user_id=%s", user.pk)
            return Response(
                {
                    "message": (
                        "Account created, but the verification email could not be delivered right now. "
                        "Please click 'Resend OTP' in a moment or try Google Sign-In."
                    ),
                    "email_delivery_failed": True,
                },
                status=status.HTTP_201_CREATED,
            )
        return Response(
            {"message": "Registration successful. Verify your email to continue."},
            status=status.HTTP_201_CREATED,
        )


class RegisterSellerView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [RegisterRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Register a customer + pending seller account",
        request=SellerRegistrationSerializer,
        responses={201: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = SellerRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        try:
            issue_email_otp(user, EmailOTP.Purpose.REGISTER)
        except EmailDeliveryError:
            logger.exception("Unable to deliver seller registration OTP for user_id=%s", user.pk)
            return Response(
                {
                    "message": (
                        "Seller account created, but the verification email could not be delivered right now. "
                        "Please click 'Resend OTP' in a moment or try Google Sign-In."
                    ),
                    "email_delivery_failed": True,
                },
                status=status.HTTP_201_CREATED,
            )
        return Response(
            {"message": "Registration successful. Verify your email to continue."},
            status=status.HTTP_201_CREATED,
        )


class VerifyEmailOTPView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [OTPRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Verify email OTP and receive JWT tokens",
        request=OTPVerificationSerializer,
        responses={200: TokenResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = OTPVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email_key = f"{serializer.validated_data['email'].lower()}:{get_client_ip(request)}"
        retry_after = get_retry_after("otp_register", email_key)
        if retry_after > 0:
            return Response(
                {
                    "detail": f"Too many wrong OTP attempts. Please wait {retry_after} seconds before trying again.",
                    "retry_after": retry_after,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        user = User.objects.filter(email__iexact=serializer.validated_data["email"]).first()
        if not user or user.is_verified:
            cooldown = record_failure("otp_register", email_key)
            resp = {"detail": "The verification code is invalid or expired."}
            if cooldown:
                resp["retry_after"] = cooldown
            return Response(resp, status=status.HTTP_400_BAD_REQUEST)
        if not verify_email_otp(user, EmailOTP.Purpose.REGISTER, serializer.validated_data["otp"]):
            cooldown = record_failure("otp_register", email_key)
            resp = {"detail": "The verification code is invalid or expired."}
            if cooldown:
                resp["retry_after"] = cooldown
                resp["detail"] = f"Invalid OTP. Please wait {cooldown} seconds before trying again."
            return Response(resp, status=status.HTTP_400_BAD_REQUEST)
        clear_failures("otp_register", email_key)
        now = timezone.now()
        user.is_verified = True
        user.save(update_fields=["is_verified", "updated_at"])
        UserVerification.objects.update_or_create(
            user=user,
            verification_type=UserVerification.VerificationType.EMAIL,
            defaults={
                "status": UserVerification.Status.VERIFIED,
                "verified_at": now,
            },
        )
        return Response(build_token_response(user), status=status.HTTP_200_OK)


class ResendOTPView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [OTPRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Resend email verification OTP",
        request=EmailSerializer,
        responses={200: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            is_verified=False,
            is_active=True,
        ).first()
        if user:
            try:
                resend_email_otp(user, EmailOTP.Purpose.REGISTER)
            except EmailDeliveryError:
                logger.exception("Unable to deliver registration OTP for user_id=%s", user.pk)
        return Response({"message": GENERIC_OTP_MESSAGE}, status=status.HTTP_200_OK)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Log in with email and password",
        request=LoginSerializer,
        responses={200: TokenResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email_val = serializer.validated_data["email"].strip()
        login_key = f"{email_val.lower()}:{get_client_ip(request)}"
        retry_after = get_retry_after("login", login_key)
        if retry_after > 0:
            return Response(
                {
                    "detail": f"Too many failed attempts. Please wait {retry_after} seconds before trying again.",
                    "retry_after": retry_after,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        user = User.objects.filter(email__iexact=email_val).first()
        if user and not user.has_usable_password():
            return Response(
                {
                    "detail": (
                        "This account was created with Google Sign-In and does not have a password yet. "
                        "Use 'Continue with Google' or click 'Forgot Password' to set one via email OTP."
                    ),
                    "code": "google_only_account",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not user or not user.check_password(serializer.validated_data["password"]):
            cooldown = record_failure("login", login_key)
            if cooldown > 0:
                return Response(
                    {
                        "detail": (
                            f"Invalid email or password. Account login is temporarily paused "
                            f"for {cooldown} seconds to protect your account."
                        ),
                        "retry_after": cooldown,
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            return Response(
                {"detail": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if not user.is_active:
            return Response(
                {"detail": "This account is inactive."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not user.is_verified:
            return Response(
                {"detail": "Email verification is required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        clear_failures("login", login_key)
        return Response(build_token_response(user), status=status.HTTP_200_OK)


class RefreshTokenView(TokenRefreshView):
    permission_classes = [AllowAny]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Refresh JWT tokens",
        request=RefreshTokenRequestSerializer,
        responses={200: RefreshTokenResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class LogoutView(APIView):
    permission_classes = [IsVerifiedActive]

    @extend_schema(
        tags=["Accounts"],
        summary="Log out and blacklist refresh token",
        request=LogoutSerializer,
        responses={200: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            token = RefreshToken(serializer.validated_data["refresh"])
            if str(token.get("user_id")) != str(request.user.pk):
                raise TokenError("Token does not belong to authenticated user.")
            token.blacklist()
        except TokenError:
            return Response(
                {"detail": "The refresh token is invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"message": "Logged out successfully."}, status=status.HTTP_200_OK)


class MeProfileView(APIView):
    permission_classes = [IsVerifiedActive]

    @extend_schema(
        tags=["Accounts"],
        summary="Get current user and role profiles",
        responses={200: UserMeSerializer, **COMMON_ERROR_RESPONSES},
    )
    def get(self, request):
        return Response(UserMeSerializer(request.user).data)

    @extend_schema(
        tags=["Accounts"],
        summary="Update current user profile",
        request=UserMeSerializer,
        responses={200: UserMeSerializer, **COMMON_ERROR_RESPONSES},
    )
    def patch(self, request):
        serializer = UserMeSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class MyVerificationsListView(generics.ListAPIView):
    serializer_class = UserVerificationSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        return UserVerification.objects.filter(user=self.request.user)


class GoogleAuthView(APIView):
    """Sign in or register via Google Identity Services (no OTP, optional password later)."""

    permission_classes = [AllowAny]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Sign in / sign up with Google ID token",
        request=GoogleAuthSerializer,
        responses={200: TokenResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    @transaction.atomic
    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "")
        if not client_id:
            return Response(
                {"detail": "Google Sign-In is not configured on the server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        id_token = serializer.validated_data["id_token"]
        role = serializer.validated_data.get("role", "customer")
        shop_name_input = (serializer.validated_data.get("shop_name") or "").strip()

        # Verify Google ID token server-side via Google's tokeninfo endpoint
        url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": id_token})
        try:
            with urllib.request.urlopen(url, timeout=15) as resp:
                token_info = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError:
            return Response(
                {"detail": "Invalid or expired Google token. Please try again."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except urllib.error.URLError as exc:
            return Response(
                {"detail": f"Could not verify Google token: {exc.reason}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if token_info.get("aud") != client_id:
            return Response(
                {"detail": "Google token audience mismatch."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if token_info.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
            return Response(
                {"detail": "Invalid Google token issuer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if str(token_info.get("email_verified", "")).lower() != "true":
            return Response(
                {"detail": "Google account email is not verified."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = (token_info.get("email") or "").strip().lower()
        if not email:
            return Response(
                {"detail": "Google account did not return an email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        full_name = (token_info.get("name") or email.split("@")[0]).strip()
        is_new_user = False
        user = User.objects.filter(email__iexact=email).first()

        if not user:
            is_new_user = True
            base_username = re.sub(r"[^a-z0-9_]", "", email.split("@")[0].lower()) or "user"
            username = base_username[:28]
            counter = 1
            while User.objects.filter(username__iexact=username).exists():
                suffix = str(counter)
                username = f"{base_username[:28 - len(suffix)]}{suffix}"
                counter += 1

            user = User(
                email=email,
                username=username,
                is_verified=True,
                is_active=True,
            )
            # No password required at Google sign-up; user can set one later if desired.
            user.set_unusable_password()
            user.save()
        elif not user.is_verified:
            user.is_verified = True
            user.save(update_fields=["is_verified", "updated_at"])

        if not hasattr(user, "customer_profile"):
            CustomerProfile.objects.create(user=user, full_name=full_name)

        # If signing in/up as a Seller, create a PENDING SellerProfile until details are completed & approved.
        if role == "seller" and not hasattr(user, "seller_profile"):
            from apps.sellers.models import SellerProfile, SellerStatusHistory
            from core.utils import generate_unique_slug

            initial_shop = shop_name_input or f"{full_name}'s Shop"
            seller = SellerProfile.objects.create(
                user=user,
                shop_name=initial_shop[:200],
                shop_slug=generate_unique_slug(SellerProfile, initial_shop, slug_field="shop_slug"),
                seller_status=SellerProfile.Status.PENDING,
            )
            SellerStatusHistory.objects.create(
                seller=seller,
                changed_by=user,
                old_status="",
                new_status=SellerProfile.Status.PENDING,
                reason="Seller account registered via Google OAuth (pending profile completion).",
            )

        payload = build_token_response(user)
        payload["is_new_user"] = is_new_user
        payload["has_usable_password"] = bool(user.has_usable_password())
        return Response(payload, status=status.HTTP_200_OK)


class SetPasswordView(APIView):
    """Allow Google OAuth users without a password to optionally set one later."""

    permission_classes = [IsVerifiedActive]

    @extend_schema(
        tags=["Accounts"],
        summary="Set an initial password (for passwordless Google accounts)",
        request=SetPasswordSerializer,
        responses={200: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = SetPasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["password"])
        request.user.save(update_fields=["password", "last_login", "updated_at"])
        return Response({"message": "Password set successfully! You can now log in with email and password."})


class ChangePasswordView(APIView):
    permission_classes = [IsVerifiedActive]

    @extend_schema(
        tags=["Accounts"],
        summary="Change current password",
        request=ChangePasswordSerializer,
        responses={200: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["password"])
        request.user.save(update_fields=["password", "last_login", "updated_at"])
        return Response({"message": "Password changed successfully."})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Request password reset OTP",
        request=EmailSerializer,
        responses={200: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=serializer.validated_data["email"]).first()
        if user:
            try:
                issue_email_otp(user, EmailOTP.Purpose.RESET)
            except EmailDeliveryError:
                logger.exception("Unable to deliver reset OTP for user_id=%s", user.pk)
        return Response({"message": GENERIC_RESET_MESSAGE})


class PasswordResetVerifyOTPView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Verify password-reset OTP",
        request=PasswordResetVerifySerializer,
        responses={
            200: {"type": "object", "properties": {"reset_token": {"type": "string"}}},
            **COMMON_ERROR_RESPONSES,
        },
    )
    def post(self, request):
        serializer = PasswordResetVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reset_key = f"{serializer.validated_data['email'].lower()}:{get_client_ip(request)}"
        retry_after = get_retry_after("otp_reset", reset_key)
        if retry_after > 0:
            return Response(
                {
                    "detail": f"Too many wrong OTP attempts. Please wait {retry_after} seconds before trying again.",
                    "retry_after": retry_after,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        user = User.objects.filter(email__iexact=serializer.validated_data["email"]).first()
        if not user or not verify_email_otp(
            user, EmailOTP.Purpose.RESET, serializer.validated_data["otp"]
        ):
            cooldown = record_failure("otp_reset", reset_key)
            resp = {"detail": "The verification code is invalid or expired."}
            if cooldown:
                resp["retry_after"] = cooldown
                resp["detail"] = f"Invalid OTP. Please wait {cooldown} seconds before trying again."
            return Response(resp, status=status.HTTP_400_BAD_REQUEST)
        clear_failures("otp_reset", reset_key)
        token = PasswordResetTokenGenerator().make_token(user)
        return Response({"reset_token": token})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    @extend_schema(
        auth=[],
        tags=["Accounts"],
        summary="Confirm password reset",
        request=PasswordResetConfirmSerializer,
        responses={200: MessageResponseSerializer, **COMMON_ERROR_RESPONSES},
    )
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"message": "Password reset successfully."})
