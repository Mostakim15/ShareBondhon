"""Reusable pagination classes for ShareBondhon API endpoints."""

from rest_framework.pagination import PageNumberPagination


class StandardResultsSetPagination(PageNumberPagination):
    """Bounded page-number pagination used across list endpoints."""

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100
