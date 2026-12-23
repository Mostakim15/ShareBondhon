"""Custom domain exceptions shared across ShareBondhon services."""

from rest_framework import status
from rest_framework.exceptions import APIException


class DomainError(APIException):
    """Base exception for recoverable business-rule violations."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "The requested operation violates a business rule."
    default_code = "domain_error"


class InsufficientStockError(DomainError):
    """Raised when inventory cannot satisfy a requested quantity."""

    default_detail = "Insufficient stock available for this product."
    default_code = "insufficient_stock"


class InvalidStateTransitionError(DomainError):
    """Raised when an entity cannot transition between the requested statuses."""

    default_detail = "Invalid status transition."
    default_code = "invalid_state_transition"
