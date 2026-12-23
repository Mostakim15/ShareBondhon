"""Role-specific profile models allowing a single user to hold multiple roles."""

from django.conf import settings
from django.db import models

from core.models import UUIDModel


class CustomerProfile(UUIDModel):
    """Customer profile mapped to customer_profiles table."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="customer_profile",
    )
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=20, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "customer_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Customer: {self.full_name} ({self.user.email})"


class ManagerProfile(UUIDModel):
    """Manager profile mapped to manager_profiles table (no Django admin access)."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="manager_profile",
    )
    employee_code = models.CharField(max_length=50, unique=True)
    designation = models.CharField(max_length=100, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "manager_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Manager: {self.employee_code} ({self.user.email})"


class AdminProfile(UUIDModel):
    """Administrator profile mapped to admin_profiles table."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="admin_profile",
    )
    employee_code = models.CharField(max_length=50, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "admin_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Admin: {self.employee_code} ({self.user.email})"
