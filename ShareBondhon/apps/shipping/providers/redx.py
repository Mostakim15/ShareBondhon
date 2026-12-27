"""RedX Logistics Open API v1.0.0-beta provider (stdlib urllib, zero extra deps)."""

import json
import urllib.error
import urllib.request

from django.conf import settings

from apps.shipping.providers.base import BaseCourierProvider, CourierProviderError


class RedXProvider(BaseCourierProvider):
    key = "redx"
    name = "RedX Logistics"

    @property
    def environment(self) -> str:
        return "sandbox" if "sandbox" in self.get_base_url().lower() else "production"

    def get_base_url(self) -> str:
        raw = (
            getattr(settings, "REDX_BASE_URL", "")
            or "https://sandbox.redx.com.bd/v1.0.0-beta"
        ).strip().rstrip("/")
        if raw and not raw.startswith(("http://", "https://")):
            raw = f"https://{raw}"
        return raw

    def is_configured(self) -> bool:
        return bool(getattr(settings, "REDX_API_TOKEN", ""))

    def _request(self, method: str, path: str, body: dict | None = None, timeout: int = 15) -> dict:
        if not self.is_configured():
            raise CourierProviderError(
                "RedX API token is not configured. Set REDX_API_TOKEN in .env."
            )
        token = getattr(settings, "REDX_API_TOKEN", "")
        url = f"{self.get_base_url()}{path}"
        headers = {
            "API-ACCESS-TOKEN": f"Bearer {token}",
            "Accept": "application/json",
            "Content-Type": "application/json",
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
                msg = (
                    err_json.get("message")
                    or err_json.get("error")
                    or err_json.get("validation_errors")
                    or raw_err[:260]
                )
            except json.JSONDecodeError:
                msg = raw_err[:260] or f"HTTP {exc.code}"
            raise CourierProviderError(f"RedX API HTTP {exc.code}: {msg}") from exc
        except (TimeoutError, urllib.error.URLError) as exc:
            reason = getattr(exc, "reason", exc)
            if "timed out" in str(reason).lower():
                raise CourierProviderError(
                    f"RedX Sandbox ({self.get_base_url()}) timed out after {timeout}s."
                ) from exc
            raise CourierProviderError(f"Could not reach RedX API: {reason}") from exc

        try:
            return json.loads(raw)
        except json.JSONDecodeError as exc:
            raise CourierProviderError("RedX API returned invalid JSON.") from exc

    def list_stores(self) -> list[dict]:
        resp = self._request("GET", "/pickup/stores", timeout=12)
        return resp.get("pickup_stores", []) or []

    def list_areas(self) -> list[dict]:
        resp = self._request("GET", "/areas", timeout=12)
        return resp.get("areas", []) or []

    def list_cities(self) -> list[dict]:
        # RedX uses flat /areas; expose areas here for interface compatibility
        return self.list_areas()

    def create_order(self, payload: dict) -> dict:
        resp = self._request("POST", "/parcel", body=payload, timeout=20)
        tracking_id = resp.get("tracking_id") or (resp.get("data") or {}).get("tracking_id") or ""
        if not tracking_id:
            raise CourierProviderError(resp.get("message") or "RedX did not return a tracking_id.")
        return {
            "provider": self.key,
            "provider_name": self.name,
            "consignment_id": tracking_id,
            "merchant_order_id": payload.get("merchant_invoice_id", ""),
            "order_status": "pickup-pending",
            "delivery_fee": None,
            "raw": resp,
        }

    def get_order_info(self, consignment_id: str) -> dict:
        # Combine parcel info and tracking events if available
        try:
            info = self._request("GET", f"/parcel/info/{consignment_id}", timeout=12)
            parcel = info.get("parcel") or info
        except CourierProviderError:
            parcel = {}
        try:
            track = self._request("GET", f"/parcel/track/{consignment_id}", timeout=12)
            tracking_events = track.get("tracking") or []
        except CourierProviderError:
            tracking_events = []
        if not parcel and not tracking_events:
            raise CourierProviderError(f"Could not fetch tracking info for {consignment_id} from RedX.")
        return {
            "tracking_id": consignment_id,
            "order_status": parcel.get("status") or (tracking_events[0].get("message_en") if tracking_events else "UNKNOWN"),
            "parcel": parcel,
            "tracking": tracking_events,
        }
