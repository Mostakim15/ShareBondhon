"""Authentication, verification, profile, and password-recovery API views."""

import logging

from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.models import EmailOTP, User, UserVerification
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
    LoginSerializer,
    LogoutSerializer,
    OTPVerificationSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetVerifySerializer,
    RefreshTokenRequestSerializer,
    RefreshTokenResponseSerializer,
    SellerRegistrationSerializer,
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
        issue_email_otp(user, EmailOTP.Purpose.REGISTER)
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
        issue_email_otp(user, EmailOTP.Purpose.REGISTER)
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
        user = User.objects.filter(email__iexact=serializer.validated_data["email"]).first()
        if not user or user.is_verified:
            return Response(
                {"detail": "The verification code is invalid or expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not verify_email_otp(user, EmailOTP.Purpose.REGISTER, serializer.validated_data["otp"]):
            return Response(
                {"detail": "The verification code is invalid or expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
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
        user = User.objects.filter(email__iexact=serializer.validated_data["email"]).first()
        if not user or not user.check_password(serializer.validated_data["password"]):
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
        user = User.objects.filter(email__iexact=serializer.validated_data["email"]).first()
        if not user or not verify_email_otp(
            user, EmailOTP.Purpose.RESET, serializer.validated_data["otp"]
        ):
            return Response(
                {"detail": "The verification code is invalid or expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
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
