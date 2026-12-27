"""Pathao Courier Merchant API v1 provider (stdlib urllib, zero extra deps)."""

import json
import urllib.error
import urllib.request

from django.conf import settings

from apps.shipping.providers.base import BaseCourierProvider, CourierProviderError


class PathaoProvider(BaseCourierProvider):
    key = "pathao"
    name = "Pathao Courier"

    @property
    def environment(self) -> str:
        return "sandbox" if "sandbox" in self.get_base_url().lower() else "production"

    def get_base_url(self) -> str:
        return (getattr(settings, "PATHAO_BASE_URL", "") or "https://courier-api-sandbox.pathao.com").rstrip("/")

    def is_configured(self) -> bool:
        return bool(getattr(settings, "PATHAO_API_TOKEN", ""))

    def _request(self, method: str, path: str, body: dict | None = None, timeout: int = 15) -> dict:
        if not self.is_configured():
            raise CourierProviderError(
                "Pathao API token is not configured. Set PATHAO_API_TOKEN in .env."
            )
        token = getattr(settings, "PATHAO_API_TOKEN", "")
        url = f"{self.get_base_url()}{path}"
        headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            "Content-Type": "application/json; charset=UTF-8",
            "User-Agent": "Mozilla/5.0 (compatible; ShareBondhon/1.0)",
        }
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urllib.request.Request(url, data=data, headers=headers, method=method)

        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            raw_err = exc.read().decode("utf-8", errors="ignore")
            try:
                err_json = json.loads(raw_err)
                msg = err_json.get("message") or err_json.get("errors") or raw_err[:220]
            except json.JSONDecodeError:
                msg = raw_err[:220] or f"HTTP {exc.code}"
            raise CourierProviderError(f"Pathao API HTTP {exc.code}: {msg}") from exc
        except (TimeoutError, urllib.error.URLError) as exc:
            reason = getattr(exc, "reason", exc)
            if "timed out" in str(reason).lower():
                raise CourierProviderError(
                    f"Pathao Sandbox ({self.get_base_url()}) timed out after {timeout}s — server did not respond in time."
                ) from exc
            raise CourierProviderError(f"Could not reach Pathao API: {reason}") from exc

        try:
            return json.loads(raw)
        except json.JSONDecodeError as exc:
            raise CourierProviderError("Pathao API returned invalid JSON.") from exc

    def list_stores(self) -> list[dict]:
        resp = self._request("GET", "/aladdin/api/v1/stores", timeout=12)
        return resp.get("data", {}).get("data", []) or []

    def list_cities(self) -> list[dict]:
        resp = self._request("GET", "/aladdin/api/v1/city-list", timeout=12)
        return resp.get("data", {}).get("data", []) or []

    def list_zones(self, city_id: int) -> list[dict]:
        resp = self._request("GET", f"/aladdin/api/v1/cities/{int(city_id)}/zone-list", timeout=12)
        return resp.get("data", {}).get("data", []) or []

    def list_areas(self, zone_id: int) -> list[dict]:
        resp = self._request("GET", f"/aladdin/api/v1/zones/{int(zone_id)}/area-list", timeout=12)
        return resp.get("data", {}).get("data", []) or []

    def create_order(self, payload: dict) -> dict:
        resp = self._request("POST", "/aladdin/api/v1/orders", body=payload, timeout=20)
        data = resp.get("data") or {}
        consignment_id = data.get("consignment_id") or ""
        if not consignment_id:
            raise CourierProviderError(resp.get("message") or "Pathao did not return a consignment_id.")
        return {
            "provider": self.key,
            "provider_name": self.name,
            "consignment_id": consignment_id,
            "merchant_order_id": data.get("merchant_order_id", ""),
            "order_status": data.get("order_status", "Pending"),
            "delivery_fee": data.get("delivery_fee"),
            "raw": data,
        }

    def get_order_info(self, consignment_id: str) -> dict:
        resp = self._request("GET", f"/aladdin/api/v1/orders/{consignment_id}/info")
        return resp.get("data") or resp
