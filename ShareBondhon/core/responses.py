"""Standard API response helpers and OpenAPI response schemas."""

from drf_spectacular.utils import OpenApiExample, OpenApiResponse
from rest_framework import serializers


class ErrorResponseSerializer(serializers.Serializer):
    """Common error payload returned by ShareBondhon API endpoints."""

    detail = serializers.CharField()
    wait = serializers.FloatField(required=False)


class MessageResponseSerializer(serializers.Serializer):
    """Simple message response payload."""

    message = serializers.CharField()


COMMON_ERROR_RESPONSES = {
    400: OpenApiResponse(
        response=ErrorResponseSerializer,
        description="Invalid request.",
        examples=[
            OpenApiExample(
                "Bad request",
                value={"detail": "The submitted data is invalid."},
                response_only=True,
                status_codes=["400"],
            )
        ],
    ),
    401: OpenApiResponse(
        response=ErrorResponseSerializer,
        description="Authentication failed.",
        examples=[
            OpenApiExample(
                "Unauthorized",
                value={"detail": "Authentication credentials were not provided."},
                response_only=True,
                status_codes=["401"],
            )
        ],
    ),
    403: OpenApiResponse(
        response=ErrorResponseSerializer,
        description="The account is not permitted to perform this action.",
        examples=[
            OpenApiExample(
                "Forbidden",
                value={"detail": "You do not have permission to perform this action."},
                response_only=True,
                status_codes=["403"],
            )
        ],
    ),
    404: OpenApiResponse(
        response=ErrorResponseSerializer,
        description="Resource not found.",
    ),
    429: OpenApiResponse(
        response=ErrorResponseSerializer,
        description="Request rate limit exceeded.",
        examples=[
            OpenApiExample(
                "Rate limited",
                value={"detail": "Request was throttled.", "wait": 60.0},
                response_only=True,
                status_codes=["429"],
            )
        ],
    ),
}
