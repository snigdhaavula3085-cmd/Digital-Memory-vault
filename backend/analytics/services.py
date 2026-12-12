import calendar
from datetime import date, timedelta
from typing import Any

from django.db.models import Count, Q, Sum
from django.db.models.functions import ExtractYear, TruncMonth
from django.utils import timezone

from collections.models import Collection
from collections.serializers import CollectionSerializer
from memories.models import Memory
from memories.serializers import MemorySerializer
from notifications.models import Notification
from notifications.serializers import NotificationSerializer
from notifications.services import generate_smart_notifications_for_user
from reminders.models import Reminder


def build_user_analytics(user, request=None) -> dict[str, Any]:
    """Computes live database statistics, media breakdown, monthly/yearly activity, and category charts."""
    generate_smart_notifications_for_user(user)
    today = timezone.localdate()

    active_qs = Memory.objects.filter(user=user, is_deleted=False)
    type_rows = active_qs.values("memory_type").annotate(count=Count("id"), size=Sum("file_size_bytes"))
    type_counts = {row["memory_type"]: row["count"] for row in type_rows}
    storage_by_type = {row["memory_type"]: row["size"] or 0 for row in type_rows}

    storage_used = active_qs.aggregate(total=Sum("file_size_bytes"))["total"] or 0

    # Monthly uploads (by created_at) and monthly capture activity (by captured_date) for last 12 months
    start_month = (today.replace(day=1) - timedelta(days=330)).replace(day=1)
    uploads_raw = (
        active_qs.filter(created_at__date__gte=start_month)
        .annotate(month=TruncMonth("created_at"))
        .values("month")
        .annotate(count=Count("id"))
        .order_by("month")
    )
    uploads_map = {row["month"].strftime("%Y-%m"): row["count"] for row in uploads_raw if row["month"]}

    captures_raw = (
        active_qs.filter(captured_date__gte=start_month)
        .annotate(month=TruncMonth("captured_date"))
        .values("month")
        .annotate(count=Count("id"))
        .order_by("month")
    )
    captures_map = {row["month"].strftime("%Y-%m"): row["count"] for row in captures_raw if row["month"]}

    monthly_uploads = []
    cursor = start_month
    for _ in range(12):
        key = cursor.strftime("%Y-%m")
        monthly_uploads.append(
            {
                "month": cursor.strftime("%b %y"),
                "key": key,
                "uploads": uploads_map.get(key, 0),
                "captured": captures_map.get(key, 0),
            }
        )
        if cursor.month == 12:
            cursor = date(cursor.year + 1, 1, 1)
        else:
            cursor = date(cursor.year, cursor.month + 1, 1)

    # Yearly activity
    yearly_raw = (
        active_qs.annotate(year=ExtractYear("captured_date"))
        .values("year")
        .annotate(count=Count("id"))
        .order_by("year")
    )
    yearly_activity = [{"year": str(r["year"]), "count": r["count"]} for r in yearly_raw if r["year"]]

    # Category-wise (collection) breakdown
    collections_qs = Collection.objects.filter(user=user)
    col_counts = (
        active_qs.values("collection__id", "collection__name", "collection__color")
        .annotate(count=Count("id"))
        .order_by("-count")
    )
    category_breakdown = []
    for row in col_counts:
        category_breakdown.append(
            {
                "name": row["collection__name"] or "Uncategorized",
                "color": row["collection__color"] or "#94a3b8",
                "count": row["count"],
            }
        )

    # Mood breakdown
    mood_raw = active_qs.exclude(mood="").values("mood").annotate(count=Count("id")).order_by("-count")
    mood_distribution = [{"mood": r["mood"], "count": r["count"]} for r in mood_raw]

    # On This Day preview (real memories only)
    date_filter = Q(captured_date__month=today.month, captured_date__day=today.day)
    if today.month == 2 and today.day == 28 and not calendar.isleap(today.year):
        date_filter |= Q(captured_date__month=2, captured_date__day=29)
    otd_qs = (
        active_qs.filter(date_filter, is_hidden_from_rewind=False, captured_date__year__lt=today.year)
        .select_related("collection")
        .prefetch_related("tags")
        .order_by("-captured_date")
    )

    recent_memories = active_qs.select_related("collection").prefetch_related("tags").order_by("-created_at")[:6]
    fav_collections = collections_qs.filter(is_favorite=True)[:6] or collections_qs[:6]
    recent_notifs = Notification.objects.filter(user=user).order_by("-created_at")[:5]

    return {
        "total_memories": active_qs.count(),
        "favorites_count": active_qs.filter(is_favorite=True).count(),
        "archived_count": active_qs.filter(is_archived=True).count(),
        "total_collections": collections_qs.count(),
        "total_reminders": Reminder.objects.filter(user=user).count(),
        "upcoming_reminders": Reminder.objects.filter(user=user, is_completed=False).count(),
        "unread_notifications": Notification.objects.filter(user=user, is_read=False).count(),
        "on_this_day_count": otd_qs.count(),
        "type_counts": {
            "photo": type_counts.get("photo", 0),
            "video": type_counts.get("video", 0),
            "audio": type_counts.get("audio", 0),
            "document": type_counts.get("document", 0),
            "diary": type_counts.get("diary", 0),
            "note": type_counts.get("note", 0),
        },
        "storage_used_bytes": storage_used,
        "storage_quota_bytes": user.storage_quota_bytes,
        "storage_by_type": storage_by_type,
        "monthly_uploads": monthly_uploads,
        "yearly_activity": yearly_activity,
        "category_breakdown": category_breakdown,
        "mood_distribution": mood_distribution,
        "recent_memories": MemorySerializer(recent_memories, many=True, context={"request": request}).data,
        "on_this_day_preview": MemorySerializer(otd_qs[:4], many=True, context={"request": request}).data,
        "favorite_collections": CollectionSerializer(fav_collections, many=True, context={"request": request}).data,
        "recent_notifications": NotificationSerializer(recent_notifs, many=True).data,
    }
