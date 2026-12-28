"""Serializers for accounts authentication, profiles, and verification."""

from django.contrib.auth import password_validation
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from apps.accounts.models import (
    CustomerProfile,
    EmailOTP,
    User,
    UserVerification,
)


class CustomerProfileSerializer(serializers.ModelSerializer):
    """Editable customer profile details."""

    class Meta:
        model = CustomerProfile
        fields = ["id", "full_name", "phone", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_phone(self, value):
        from core.validators import validate_phone_number
        return validate_phone_number(value)


class UserVerificationSerializer(serializers.ModelSerializer):
    """Read-only user verification status."""

    class Meta:
        model = UserVerification
        fields = ["id", "verification_type", "status", "verified_at", "created_at"]
        read_only_fields = fields


class BaseRegistrationSerializer(serializers.Serializer):
    """Shared validation for account registration."""

    email = serializers.EmailField()
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    full_name = serializers.CharField(max_length=200)
    tc_accepted = serializers.BooleanField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def validate_username(self, value):
        cleaned = value.strip()
        if cleaned and User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate_tc_accepted(self, value):
        if value is not True:
            raise serializers.ValidationError("You must accept the terms and conditions.")
        return value

    def validate_password(self, value):
        try:
            password_validation.validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})

        from core.utils import normalize_username

        candidate_username = (attrs.get("username") or "").strip().lower() or normalize_username(
            attrs["email"]
        )
        candidate_user = User(email=attrs["email"], username=candidate_username)
        try:
            password_validation.validate_password(attrs["password"], user=candidate_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs


class CustomerRegistrationSerializer(BaseRegistrationSerializer):
    """Register a customer account (may later apply to become a seller)."""

    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)

    def validate_phone(self, value):
        from core.validators import validate_phone_number
        return validate_phone_number(value)

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop("password_confirm")
        full_name = validated_data.pop("full_name")
        phone = validated_data.pop("phone", "")
        username = validated_data.pop("username", "") or None
        try:
            user = User.objects.create_user(
                email=validated_data["email"],
                username=username,
                password=validated_data["password"],
                tc_accepted=validated_data["tc_accepted"],
                is_verified=False,
            )
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        CustomerProfile.objects.create(user=user, full_name=full_name, phone=phone)
        UserVerification.objects.create(
            user=user,
            verification_type=UserVerification.VerificationType.EMAIL,
            status=UserVerification.Status.PENDING,
        )
        return user


class SellerRegistrationSerializer(BaseRegistrationSerializer):
    """Register an account with BOTH CustomerProfile and pending SellerProfile."""

    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    shop_name = serializers.CharField(max_length=200)
    shop_description = serializers.CharField(required=False, allow_blank=True, default="")
    business_type = serializers.ChoiceField(
        choices=[
            ("INDIVIDUAL", "Individual"),
            ("SHOP", "Shop"),
            ("PHARMACY", "Pharmacy"),
            ("ORGANIZATION", "Organization"),
        ],
        default="INDIVIDUAL",
    )

    def validate_phone(self, value):
        from core.validators import validate_phone_number
        return validate_phone_number(value)

    @transaction.atomic
    def create(self, validated_data):
        from apps.sellers.models import SellerProfile, SellerStatusHistory
        from core.utils import generate_unique_slug

        validated_data.pop("password_confirm")
        full_name = validated_data.pop("full_name")
        phone = validated_data.pop("phone", "")
        username = validated_data.pop("username", "") or None
        shop_name = validated_data.pop("shop_name")
        shop_description = validated_data.pop("shop_description", "")
        business_type = validated_data.pop("business_type", "INDIVIDUAL")

        try:
            user = User.objects.create_user(
                email=validated_data["email"],
                username=username,
                password=validated_data["password"],
                tc_accepted=validated_data["tc_accepted"],
                is_verified=False,
            )
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        CustomerProfile.objects.create(user=user, full_name=full_name, phone=phone)
        seller = SellerProfile.objects.create(
            user=user,
            shop_name=shop_name,
            shop_slug=generate_unique_slug(SellerProfile, shop_name, slug_field="shop_slug"),
            shop_description=shop_description,
            business_type=business_type,
            seller_status=SellerProfile.Status.PENDING,
        )
        SellerStatusHistory.objects.create(
            seller=seller,
            old_status="",
            new_status=SellerProfile.Status.PENDING,
            reason="Initial seller registration.",
        )
        UserVerification.objects.create(
            user=user,
            verification_type=UserVerification.VerificationType.EMAIL,
            status=UserVerification.Status.PENDING,
        )
        return user


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField()


class OTPVerificationSerializer(EmailSerializer):
    otp = serializers.RegexField(r"^\d{6}$")


class LoginSerializer(EmailSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class TokenResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()
    roles = serializers.ListField(child=serializers.CharField())
    seller_status = serializers.CharField(required=False, allow_null=True)


class RefreshTokenRequestSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class RefreshTokenResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField(required=False)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class UserMeSerializer(serializers.ModelSerializer):
    """Represents the authenticated user and all attached role profiles."""

    roles = serializers.ListField(child=serializers.CharField(), read_only=True)
    customer_profile = CustomerProfileSerializer(required=False)
    seller_status = serializers.SerializerMethodField()
    has_manager_profile = serializers.BooleanField(source="is_manager", read_only=True)
    has_admin_profile = serializers.BooleanField(source="is_admin_role", read_only=True)
    has_usable_password = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "is_verified",
            "roles",
            "customer_profile",
            "seller_status",
            "has_manager_profile",
            "has_admin_profile",
            "has_usable_password",
            "date_joined",
        ]
        read_only_fields = [
            "id",
            "email",
            "is_verified",
            "roles",
            "seller_status",
            "has_manager_profile",
            "has_admin_profile",
            "has_usable_password",
            "date_joined",
        ]

    def get_seller_status(self, obj) -> str | None:
        seller = getattr(obj, "seller_profile", None)
        return seller.seller_status if seller else None

    def get_has_usable_password(self, obj) -> bool:
        return bool(obj.has_usable_password())

    @transaction.atomic
    def update(self, instance, validated_data):
        customer_data = validated_data.pop("customer_profile", None)
        if "username" in validated_data:
            new_username = validated_data["username"].strip().lower()
            if (
                User.objects.exclude(pk=instance.pk)
                .filter(username__iexact=new_username)
                .exists()
            ):
                raise serializers.ValidationError(
                    {"username": "This username is already taken."}
                )
            instance.username = new_username
            instance.save(update_fields=["username", "updated_at"])

        if customer_data is not None:
            CustomerProfile.objects.update_or_create(
                user=instance,
                defaults=customer_data,
            )
        return instance


class GoogleAuthSerializer(serializers.Serializer):
    id_token = serializers.CharField(trim_whitespace=True)
    role = serializers.ChoiceField(choices=["customer", "seller"], required=False, default="customer")
    shop_name = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class SetPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = self.context["request"].user
        if user.has_usable_password():
            raise serializers.ValidationError(
                {"detail": "Password is already set. Use Change Password instead."}
            )
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        try:
            password_validation.validate_password(attrs["password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, trim_whitespace=False)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["old_password"]):
            raise serializers.ValidationError({"old_password": "The current password is incorrect."})
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        try:
            password_validation.validate_password(attrs["password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs


class PasswordResetVerifySerializer(OTPVerificationSerializer):
    pass


class PasswordResetConfirmSerializer(serializers.Serializer):
    email = serializers.EmailField()
    reset_token = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = User.objects.filter(email__iexact=attrs["email"]).first()
        token_generator = PasswordResetTokenGenerator()
        if not user or not token_generator.check_token(user, attrs["reset_token"]):
            raise serializers.ValidationError(
                {"reset_token": "The password reset authorization is invalid or expired."}
            )
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        try:
            password_validation.validate_password(attrs["password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        attrs["user"] = user
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = validated_data["user"]
        user.set_password(validated_data["password"])
        user.save(update_fields=["password", "last_login", "updated_at"])
        EmailOTP.objects.filter(user=user, is_used=False).update(is_used=True)
        return user
