from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q

from core.models import UUIDModel


class ShippingRate(UUIDModel):
    """Manager-configurable delivery charges per zone (Inside / Outside Dhaka)."""

    class Zone(models.TextChoices):
        INSIDE_DHAKA = "INSIDE_DHAKA", "Inside Dhaka"
        OUTSIDE_DHAKA = "OUTSIDE_DHAKA", "Outside Dhaka"

    zone = models.CharField(max_length=30, choices=Zone.choices, unique=True)
    label_en = models.CharField(max_length=80)
    label_bn = models.CharField(max_length=80)
    charge = models.DecimalField(max_digits=10, decimal_places=2)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="updated_shipping_rates",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "shipping_rates"
        ordering = ["charge"]
        constraints = [
            models.CheckConstraint(condition=Q(charge__gte=0), name="chk_shipping_rate_nn"),
        ]

    @classmethod
    def ensure_defaults(cls):
        defaults = [
            (cls.Zone.INSIDE_DHAKA, "Inside Dhaka", "ঢাকার ভেতরে", Decimal("80.00")),
            (cls.Zone.OUTSIDE_DHAKA, "Outside Dhaka", "ঢাকার বাইরে", Decimal("120.00")),
        ]
        for zone, label_en, label_bn, charge in defaults:
            cls.objects.get_or_create(
                zone=zone,
                defaults={"label_en": label_en, "label_bn": label_bn, "charge": charge},
            )
        return cls.objects.all()

    def __str__(self):
        return f"{self.label_en}: {self.charge} BDT"


class CourierService(UUIDModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    website = models.URLField(blank=True, default="")
    tracking_url_template = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "courier_services"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Shipment(UUIDModel):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        BOOKED = "BOOKED", "Booked"
        PICKED_UP = "PICKED_UP", "Picked Up"
        IN_TRANSIT = "IN_TRANSIT", "In Transit"
        DELIVERED = "DELIVERED", "Delivered"
        FAILED = "FAILED", "Failed"

    seller_order = models.ForeignKey(
        "orders.SellerOrder",
        on_delete=models.PROTECT,
        related_name="shipments",
    )
    courier = models.ForeignKey(
        CourierService,
        on_delete=models.PROTECT,
        related_name="shipments",
    )
    booked_by = models.ForeignKey(
        "accounts.ManagerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="booked_shipments",
    )
    tracking_number = models.CharField(max_length=150)
    pickup_address_snapshot = models.JSONField()
    drop_address_snapshot = models.JSONField()
    delivery_charge = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    shipment_status = models.CharField(max_length=30, choices=Status.choices, default=Status.PENDING)
    booked_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "shipments"
        constraints = [
            models.UniqueConstraint(
                fields=["courier", "tracking_number"],
                name="uniq_shipment_courier_tracking",
            ),
            models.CheckConstraint(condition=Q(delivery_charge__gte=0), name="chk_shipment_charge_nn"),
        ]
        indexes = [
            models.Index(fields=["tracking_number"], name="idx_shipments_tracking"),
        ]

    def __str__(self):
        return f"{self.courier.name}: {self.tracking_number}"


class ShipmentTracking(UUIDModel):
    shipment = models.ForeignKey(Shipment, on_delete=models.CASCADE, related_name="tracking_events")
    status = models.CharField(max_length=30)
    location = models.CharField(max_length=200, blank=True, default="")
    description = models.TextField(blank=True, default="")
    event_time = models.DateTimeField()

    class Meta:
        db_table = "shipment_tracking"
        ordering = ["-event_time"]
        indexes = [
            models.Index(fields=["shipment", "event_time"], name="idx_ship_track_time"),
        ]
