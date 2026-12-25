"""Calendar days in Brasília time, where the clients are."""

from datetime import date, datetime, timedelta, timezone

BRASILIA = timezone(timedelta(hours=-3))


def local_day(value: datetime) -> date:
    """Day of a stored instant. SQLite returns naive values, which are in UTC."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(BRASILIA).date()


def today() -> date:
    return datetime.now(BRASILIA).date()
