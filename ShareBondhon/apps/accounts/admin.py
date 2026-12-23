"""Django admin registrations for accounts models."""

from django import forms
from django.contrib import admin
from django.contrib.auth import password_validation
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import ReadOnlyPasswordHashField
from django.core.exceptions import ValidationError

from apps.accounts.models import (
    AdminProfile,
    CustomerProfile,
    EmailOTP,
    ManagerProfile,
    User,
    UserVerification,
)
from core.admin import admin_site


class UserCreationForm(forms.ModelForm):
    password1 = forms.CharField(label="Password", widget=forms.PasswordInput)
    password2 = forms.CharField(label="Confirm password", widget=forms.PasswordInput)

    class Meta:
        model = User
        fields = ("email", "username", "tc_accepted", "is_verified", "is_active", "is_staff")

    def clean_password2(self):
        p1 = self.cleaned_data.get("password1")
        p2 = self.cleaned_data.get("password2")
        if p1 and p2 and p1 != p2:
            raise ValidationError("Passwords do not match.")
        if p2:
            password_validation.validate_password(p2)
        return p2

    def save(self, commit=True):
        user = super().save(commit=False)
        user.set_password(self.cleaned_data["password1"])
        if commit:
            user.save()
        return user


class UserChangeForm(forms.ModelForm):
    password = ReadOnlyPasswordHashField()

    class Meta:
        model = User
        fields = (
            "email",
            "username",
            "password",
            "tc_accepted",
            "is_verified",
            "is_active",
            "is_staff",
            "is_superuser",
        )

    def clean_password(self):
        return self.initial["password"]


@admin.register(User, site=admin_site)
class UserAdmin(BaseUserAdmin):
    form = UserChangeForm
    add_form = UserCreationForm
    list_display = ("email", "username", "is_verified", "is_active", "is_staff", "created_at")
    list_filter = ("is_verified", "is_active", "is_staff", "is_superuser")
    search_fields = ("email", "username")
    ordering = ("-created_at",)
    readonly_fields = ("id", "date_joined", "created_at", "updated_at")
    filter_horizontal = ("groups", "user_permissions")
    fieldsets = (
        ("Credentials", {"fields": ("id", "email", "username", "password")}),
        ("Flags", {"fields": ("tc_accepted", "is_verified", "is_active", "is_staff", "is_superuser")}),
        ("Permissions", {"fields": ("groups", "user_permissions")}),
        ("Timestamps", {"fields": ("date_joined", "created_at", "updated_at")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": (
                    "email",
                    "username",
                    "tc_accepted",
                    "is_verified",
                    "is_active",
                    "is_staff",
                    "password1",
                    "password2",
                ),
            },
        ),
    )


@admin.register(CustomerProfile, site=admin_site)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ("full_name", "user", "phone", "created_at")
    search_fields = ("full_name", "user__email", "phone")


@admin.register(ManagerProfile, site=admin_site)
class ManagerProfileAdmin(admin.ModelAdmin):
    list_display = ("employee_code", "designation", "user", "created_at")
    search_fields = ("employee_code", "user__email")


@admin.register(AdminProfile, site=admin_site)
class AdminProfileAdmin(admin.ModelAdmin):
    list_display = ("employee_code", "user", "created_at")
    search_fields = ("employee_code", "user__email")


@admin.register(UserVerification, site=admin_site)
class UserVerificationAdmin(admin.ModelAdmin):
    list_display = ("user", "verification_type", "status", "verified_at", "created_at")
    list_filter = ("verification_type", "status")
    search_fields = ("user__email",)


@admin.register(EmailOTP, site=admin_site)
class ReadOnlyEmailOTPAdmin(admin.ModelAdmin):
    list_display = ("user", "purpose", "attempts", "is_used", "created_at", "expires_at")
    list_filter = ("purpose", "is_used")
    search_fields = ("user__email",)
    readonly_fields = ("user", "purpose", "code_hash", "attempts", "is_used", "created_at", "expires_at")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
