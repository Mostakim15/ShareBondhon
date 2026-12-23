"""Atomic inventory operations: adjust, reserve, release, and commit sales."""

from django.db import transaction

from apps.inventory.models import Inventory, StockMovement, StockReservation
from core.exceptions import InsufficientStockError


@transaction.atomic
def adjust_stock(
    *,
    product,
    quantity_delta: int,
    actor=None,
    movement_type: str = StockMovement.MovementType.ADJUSTMENT,
    note: str = "",
) -> Inventory:
    inventory, _ = Inventory.objects.select_for_update().get_or_create(product=product)
    new_qty = inventory.available_quantity + quantity_delta
    if new_qty < 0:
        raise InsufficientStockError(
            f"Cannot reduce stock below 0 for '{product.title}'."
        )
    inventory.available_quantity = new_qty
    inventory.save(update_fields=["available_quantity", "updated_at"])
    StockMovement.objects.create(
        inventory=inventory,
        movement_type=movement_type,
        quantity_delta=quantity_delta,
        note=note,
        actor=actor,
    )
    return inventory


@transaction.atomic
def reserve_stock(*, product, quantity: int, order_id, actor=None) -> StockReservation:
    inventory, _ = Inventory.objects.select_for_update().get_or_create(product=product)
    if inventory.available_quantity < quantity:
        raise InsufficientStockError(
            f"Only {inventory.available_quantity} unit(s) available for '{product.title}'."
        )
    inventory.available_quantity -= quantity
    inventory.reserved_quantity += quantity
    inventory.save(update_fields=["available_quantity", "reserved_quantity", "updated_at"])

    reservation = StockReservation.objects.create(
        inventory=inventory,
        order_id=order_id,
        quantity=quantity,
        status=StockReservation.Status.ACTIVE,
    )
    StockMovement.objects.create(
        inventory=inventory,
        movement_type=StockMovement.MovementType.RESERVE,
        quantity_delta=-quantity,
        note=f"Reserved for order {order_id}",
        reference_id=order_id,
        actor=actor,
    )
    return reservation


@transaction.atomic
def release_order_reservations(*, order_id, actor=None) -> None:
    reservations = StockReservation.objects.select_for_update().select_related("inventory").filter(
        order_id=order_id,
        status=StockReservation.Status.ACTIVE,
    )
    for res in reservations:
        inv = Inventory.objects.select_for_update().get(pk=res.inventory_id)
        release_qty = min(res.quantity, inv.reserved_quantity)
        inv.reserved_quantity -= release_qty
        inv.available_quantity += release_qty
        inv.save(update_fields=["available_quantity", "reserved_quantity", "updated_at"])
        res.status = StockReservation.Status.RELEASED
        res.save(update_fields=["status", "updated_at"])
        StockMovement.objects.create(
            inventory=inv,
            movement_type=StockMovement.MovementType.RELEASE,
            quantity_delta=release_qty,
            note=f"Released from cancelled order {order_id}",
            reference_id=order_id,
            actor=actor,
        )


@transaction.atomic
def consume_order_reservations(*, order_id, actor=None) -> None:
    reservations = StockReservation.objects.select_for_update().filter(
        order_id=order_id,
        status=StockReservation.Status.ACTIVE,
    )
    for res in reservations:
        inv = Inventory.objects.select_for_update().get(pk=res.inventory_id)
        consume_qty = min(res.quantity, inv.reserved_quantity)
        inv.reserved_quantity -= consume_qty
        inv.sold_quantity += consume_qty
        inv.save(update_fields=["reserved_quantity", "sold_quantity", "updated_at"])
        res.status = StockReservation.Status.CONSUMED
        res.save(update_fields=["status", "updated_at"])
        StockMovement.objects.create(
            inventory=inv,
            movement_type=StockMovement.MovementType.SALE,
            quantity_delta=0,
            note=f"Fulfilled for order {order_id}",
            reference_id=order_id,
            actor=actor,
        )
