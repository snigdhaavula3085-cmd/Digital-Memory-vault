import calendar
from datetime import date, timedelta
from .models import Reminder


def _clamp_day(year: int, month: int, day: int) -> date:
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(day, last_day))


def next_occurrence(reminder: Reminder, ref_date: date) -> date:
    """Computes the next active occurrence of a reminder on or after ref_date."""
    base = reminder.remind_date
    if reminder.recurrence == Reminder.Recurrence.NONE or base >= ref_date:
        return base

    if reminder.recurrence == Reminder.Recurrence.DAILY:
        return ref_date

    if reminder.recurrence == Reminder.Recurrence.WEEKLY:
        delta_days = (ref_date - base).days
        weeks = (delta_days + 6) // 7
        return base + timedelta(weeks=weeks)

    if reminder.recurrence == Reminder.Recurrence.MONTHLY:
        year, month = ref_date.year, ref_date.month
        candidate = _clamp_day(year, month, base.day)
        if candidate < ref_date:
            month += 1
            if month > 12:
                month = 1
                year += 1
            candidate = _clamp_day(year, month, base.day)
        return candidate

    if reminder.recurrence == Reminder.Recurrence.YEARLY:
        candidate = _clamp_day(ref_date.year, base.month, base.day)
        if candidate < ref_date:
            candidate = _clamp_day(ref_date.year + 1, base.month, base.day)
        return candidate

    return base


def occurrences_in_month(reminders, year: int, month: int) -> dict[str, list[dict]]:
    """Expands reminders into {YYYY-MM-DD: [summary_dict, ...]} for a given calendar month."""
    _, days_in_month = calendar.monthrange(year, month)
    month_start = date(year, month, 1)
    month_end = date(year, month, days_in_month)
    result: dict[str, list[dict]] = {}

    def _add(d: date, rem: Reminder):
        key = d.isoformat()
        result.setdefault(key, []).append(
            {
                "id": rem.id,
                "title": rem.title,
                "category": rem.category,
                "recurrence": rem.recurrence,
                "remind_time": rem.remind_time.strftime("%H:%M") if rem.remind_time else None,
                "is_completed": rem.is_completed,
                "notify_days_before": rem.notify_days_before,
            }
        )

    for rem in reminders:
        base = rem.remind_date
        if base > month_end:
            continue

        if rem.recurrence == Reminder.Recurrence.NONE:
            if month_start <= base <= month_end:
                _add(base, rem)
        elif rem.recurrence == Reminder.Recurrence.DAILY:
            cur = max(base, month_start)
            while cur <= month_end:
                _add(cur, rem)
                cur += timedelta(days=1)
        elif rem.recurrence == Reminder.Recurrence.WEEKLY:
            cur = base
            if cur < month_start:
                weeks = (month_start - cur).days // 7
                cur = cur + timedelta(weeks=weeks)
                while cur < month_start:
                    cur += timedelta(weeks=1)
            while cur <= month_end:
                _add(cur, rem)
                cur += timedelta(weeks=1)
        elif rem.recurrence == Reminder.Recurrence.MONTHLY:
            occ = _clamp_day(year, month, base.day)
            if occ >= base:
                _add(occ, rem)
        elif rem.recurrence == Reminder.Recurrence.YEARLY:
            if base.month == month:
                occ = _clamp_day(year, month, base.day)
                if occ >= base:
                    _add(occ, rem)

    return result
