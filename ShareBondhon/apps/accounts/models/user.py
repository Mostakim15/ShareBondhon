"""Custom UUID User model aligned with the ShareBondhon ERD."""

from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.contrib.auth.password_validation import validate_password
from django.db import models
from django.utils import timezone

from core.models import UUIDModel, TimestampedModel
from core.utils import normalize_username


class UserManager(BaseUserManager):
    """Manager for email-authenticated ShareBondhon users."""

    use_in_migrations = True

    def _generate_unique_username(self, email: str, requested: str | None = None) -> str:
        base = (requested or normalize_username(email)).strip().lower()[:120]
        candidate = base
        counter = 1
        while self.model.objects.filter(username__iexact=candidate).exists():
            counter += 1
            candidate = f"{base[:110]}-{counter}"
        return candidate

    def create_user(
        self,
        email: str,
        password: str | None = None,
        username: str | None = None,
        is_verified: bool = False,
        **extra_fields,
    ):
        if not email:
            raise ValueError("An email address is required.")
        normalized_email = self.normalize_email(email)
        final_username = self._generate_unique_username(normalized_email, username)
        user = self.model(
            email=normalized_email,
            username=final_username,
            is_verified=is_verified,
            **extra_fields,
        )
        if password is not None:
            validate_password(password, user=user)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str | None = None, **extra_fields):
        extra_fields["is_staff"] = True
        extra_fields["is_superuser"] = True
        extra_fields["is_active"] = True
        extra_fields["is_verified"] = True
        user = self.create_user(email=email, password=password, **extra_fields)
        from apps.accounts.models.profiles import AdminProfile

        if not hasattr(user, "admin_profile"):
            AdminProfile.objects.create(
                user=user,
                employee_code=f"ADM-{str(user.id)[:8].upper()}",
            )
        return user


class User(UUIDModel, TimestampedModel, AbstractBaseUser, PermissionsMixin):
    """Core user account; capabilities are granted via separate role profile tables."""

    email = models.EmailField(max_length=254, unique=True)
    username = models.CharField(max_length=150, unique=True)
    tc_accepted = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    class Meta:
        db_table = "users"
        ordering = ["-created_at"]

    def __str__(self):
        return self.email

    @property
    def is_customer(self) -> bool:
        return hasattr(self, "customer_profile")

    @property
    def is_seller(self) -> bool:
        return hasattr(self, "seller_profile")

    @property
    def is_approved_seller(self) -> bool:
        seller = getattr(self, "seller_profile", None)
        return bool(seller and seller.seller_status == "APPROVED")

    @property
    def is_manager(self) -> bool:
        return hasattr(self, "manager_profile")

    @property
    def is_admin_role(self) -> bool:
        return self.is_superuser or hasattr(self, "admin_profile")

    @property
    def roles(self) -> list[str]:
        active_roles = []
        if self.is_customer:
            active_roles.append("CUSTOMER")
        if self.is_seller:
            active_roles.append("SELLER")
        if self.is_manager:
            active_roles.append("MANAGER")
        if self.is_admin_role:
            active_roles.append("ADMIN")
        return active_roles
