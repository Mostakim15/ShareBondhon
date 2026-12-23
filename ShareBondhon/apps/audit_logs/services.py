from apps.audit_logs.models import AuditLog


def log_audit_event(
    *,
    actor=None,
    action: str,
    target_type: str,
    target_id: str = "",
    old_values: dict | None = None,
    new_values: dict | None = None,
) -> AuditLog:
    return AuditLog.objects.create(
        actor=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
        action=action,
        target_type=target_type,
        target_id=target_id,
        old_values=old_values or {},
        new_values=new_values or {},
    )
