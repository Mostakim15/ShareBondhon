"""Restricted Django admin site shared across ShareBondhon apps."""

from django import forms
from django.contrib.admin import AdminSite
from django.contrib.auth.forms import AuthenticationForm
from django.core.exceptions import ValidationError


class AdminOnlyAuthenticationForm(AuthenticationForm):
    """Restrict Django admin sign-in strictly to staff/admin accounts."""

    username = forms.EmailField(label="Email")

    def confirm_login_allowed(self, user):
        super().confirm_login_allowed(user)
        if not (user.is_staff and user.is_active):
            raise ValidationError(
                "Only active administrator accounts may access the Django admin.",
                code="admin_role_required",
            )


class RestrictedAdminSite(AdminSite):
    """Allow only active staff/superuser accounts into the Django admin."""

    login_form = AdminOnlyAuthenticationForm
    site_header = "ShareBondhon Administration"
    site_title = "ShareBondhon Admin"
    index_title = "Marketplace Administration"

    def has_permission(self, request):
        user = request.user
        return bool(user.is_authenticated and user.is_active and user.is_staff)


admin_site = RestrictedAdminSite(name="admin")
