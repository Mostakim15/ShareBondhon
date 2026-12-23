"""Role and account-state DRF permissions using profile-based multi-role access."""

from rest_framework.permissions import BasePermission


class IsVerifiedActive(BasePermission):
    """Require an authenticated, active, email-verified user account."""

    message = "An active, verified account is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_verified
        )


class IsCustomer(IsVerifiedActive):
    """Allow verified active accounts that hold a CustomerProfile."""

    message = "A customer profile is required."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_customer


class IsSeller(IsVerifiedActive):
    """Allow verified active accounts that hold a SellerProfile (any status)."""

    message = "A seller profile is required."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_seller


class IsApprovedSeller(IsSeller):
    """Allow verified active sellers whose SellerProfile is APPROVED."""

    message = "An approved seller account is required."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_approved_seller


class IsManager(IsVerifiedActive):
    """Allow verified active accounts that hold a ManagerProfile."""

    message = "A manager profile is required."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_manager


class IsAdminRole(IsVerifiedActive):
    """Allow verified active administrator accounts."""

    message = "Administrator privileges are required."

    def has_permission(self, request, view):
        user = request.user
        return super().has_permission(request, view) and (
            user.is_superuser or user.is_admin_role
        )


class IsManagerOrAdmin(IsVerifiedActive):
    """Allow verified active managers or administrators."""

    message = "Manager or administrator privileges are required."

    def has_permission(self, request, view):
        user = request.user
        return super().has_permission(request, view) and (
            user.is_manager or user.is_superuser or user.is_admin_role
        )
