"""Abstract base interface for pluggable courier API providers."""

from abc import ABC, abstractmethod


class CourierProviderError(Exception):
    """Raised when an external courier API call fails or is misconfigured."""


class BaseCourierProvider(ABC):
    key: str = ""
    name: str = ""
    environment: str = "sandbox"

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True if required credentials are set in environment."""

    @abstractmethod
    def get_base_url(self) -> str:
        """Return configured API host URL."""

    @abstractmethod
    def list_stores(self) -> list[dict]:
        """Return merchant pickup stores from provider API."""

    @abstractmethod
    def list_cities(self) -> list[dict]:
        """Return supported cities list from provider API."""

    @abstractmethod
    def create_order(self, payload: dict) -> dict:
        """Create a parcel delivery order and return normalized tracking result."""

    @abstractmethod
    def get_order_info(self, consignment_id: str) -> dict:
        """Fetch live order/parcel tracking status."""

    def summary(self) -> dict:
        return {
            "key": self.key,
            "name": self.name,
            "environment": self.environment,
            "is_configured": self.is_configured(),
            "base_url": self.get_base_url(),
            "status": "ACTIVE" if self.is_configured() else "NOT_CONFIGURED",
        }
