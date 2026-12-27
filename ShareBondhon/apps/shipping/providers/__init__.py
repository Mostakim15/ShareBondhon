"""Pluggable courier provider registry — add new couriers (Steadfast, RedX, etc.) here."""

from apps.shipping.providers.base import BaseCourierProvider, CourierProviderError
from apps.shipping.providers.pathao import PathaoProvider
from apps.shipping.providers.redx import RedXProvider

PROVIDER_REGISTRY: dict[str, BaseCourierProvider] = {
    "pathao": PathaoProvider(),
    "redx": RedXProvider(),
}

# Placeholders shown in Manager UI so future couriers plug into the exact same slot
PLANNED_PROVIDERS = [
    {"key": "steadfast", "name": "Steadfast Courier", "status": "COMING_SOON", "is_configured": False},
]


def get_provider(key: str) -> BaseCourierProvider:
    provider = PROVIDER_REGISTRY.get((key or "").strip().lower())
    if not provider:
        raise CourierProviderError(f"Unsupported courier provider: {key}")
    return provider


def list_all_providers() -> list[dict]:
    active = [p.summary() for p in PROVIDER_REGISTRY.values()]
    return active + PLANNED_PROVIDERS
