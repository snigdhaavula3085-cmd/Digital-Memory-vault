from collections import defaultdict
from datetime import date, timedelta
import json

from django.contrib.auth.hashers import check_password
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsOwnerOrAdmin
from .ai_engine import compute_embedding, semantic_rank_memories, summarize_text
from .models import Collection, Memory, Notification, Reminder, ShareLink, Tag
from .serializers import (
    CollectionSerializer,
    MemorySerializer,
    NotificationSerializer,
    ReminderSerializer,
    ShareLinkSerializer,
    TagSerializer,
)


def _generate_smart_notifications_for_user(user) -> None:
    """Generates deduped On This Day & upcoming Smart Reminder notifications."""
    today = timezone.localdate()

    # 1. On This Day notifications
    if user.enable_on_this_day_notifications:
        flashbacks = Memory.objects.filter(
            user=user,
            is_deleted=False,
            captured_date__month=today.month,
            captured_date__day=today.day,
            captured_date__year__lt=today.year,
        ).order_by("-captured_date")

        for mem in flashbacks[:5]:
            years_ago = today.year - mem.captured_date.year
            year_label = "1 year ago" if years_ago == 1 else f"{years_ago} years ago"
            dedupe = f"otd:{user.id}:{today.isoformat()}:{mem.id}"
            if not Notification.objects.filter(user=user, dedupe_key=dedupe).exists():
                if mem.location:
                    msg = f"You visited {mem.location} {year_label} today ({mem.title})."
                else:
                    msg = f"Your special memory '{mem.title}' from {year_label} today is waiting for you."
                Notification.objects.create(
                    user=user,
                    memory=mem,
                    kind=Notification.Kind.ON_THIS_DAY,
                    title=f"Memory Rewind · {year_label.title()}",
                    message=msg,
                    dedupe_key=dedupe,
                )

    # 2. Upcoming Smart Reminder notifications
    if user.enable_reminder_notifications:
        active_reminders = Reminder.objects.filter(user=user, is_completed=False)
        for rem in active_reminders:
            target_date = rem.remind_date
            if rem.recurrence == Reminder.Recurrence.YEARLY:
                try:
                    target_date = date(today.year, rem.remind_date.month, rem.remind_date.day)
                except ValueError:
                    target_date = date(today.year, rem.remind_date.month, 28)
                if target_date < today:
                    try:
                        target_date = date(today.year + 1, rem.remind_date.month, rem.remind_date.day)
                    except ValueError:
                        target_date = date(today.year + 1, rem.remind_date.month, 28)

            days_until = (target_date - today).days
            if 0 <= days_until <= rem.notify_days_before:
                dedupe = f"rem:{user.id}:{target_date.isoformat()}:{rem.id}"
                if not Notification.objects.filter(user=user, dedupe_key=dedupe).exists():
                    when_str = "today" if days_until == 0 else ("tomorrow" if days_until == 1 else f"in {days_until} days")
                    Notification.objects.create(
                        user=user,
                        reminder=rem,
                        memory=rem.memory,
                        kind=Notification.Kind.REMINDER,
                        title=f"Upcoming {rem.get_category_display()}: {rem.title}",
                        message=f"'{rem.title}' is coming up {when_str} ({target_date.strftime('%b %d, %Y')}).",
                        dedupe_key=dedupe,
                    )


class CollectionViewSet(viewsets.ModelViewSet):
    serializer_class = CollectionSerializer
    permission_classes = (permissions.IsAuthenticated, IsOwnerOrAdmin)

    def get_queryset(self):
        return Collection.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class TagListView(generics.ListAPIView):
    serializer_class = TagSerializer

    def get_queryset(self):
        return Tag.objects.filter(user=self.request.user)


class MemoryViewSet(viewsets.ModelViewSet):
    serializer_class = MemorySerializer
    permission_classes = (permissions.IsAuthenticated, IsOwnerOrAdmin)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_queryset(self):
        qs = (
            Memory.objects.filter(user=self.request.user)
            .select_related("collection")
            .prefetch_related("tags")
        )
        include_deleted = self.request.query_params.get("deleted") == "true"
        qs = qs.filter(is_deleted=include_deleted)

        if self.action == "list":
            archived_param = self.request.query_params.get("archived")
            if archived_param == "true":
                qs = qs.filter(is_archived=True)
            elif archived_param != "all":
                qs = qs.filter(is_archived=False)

            mem_type = self.request.query_params.get("type")
            if mem_type:
                qs = qs.filter(memory_type=mem_type)

            collection_id = self.request.query_params.get("collection")
            if collection_id:
                qs = qs.filter(collection_id=collection_id)

            tag = self.request.query_params.get("tag")
            if tag:
                qs = qs.filter(tags__name__iexact=tag.strip())

            favorite = self.request.query_params.get("favorite")
            if favorite == "true":
                qs = qs.filter(is_favorite=True)

            q = self.request.query_params.get("q", "").strip()
            if q:
                qs = qs.filter(
                    Q(title__icontains=q)
                    | Q(description__icontains=q)
                    | Q(ai_caption__icontains=q)
                    | Q(ai_summary__icontains=q)
                    | Q(ocr_text__icontains=q)
                    | Q(location__icontains=q)
                    | Q(tags__name__icontains=q)
                ).distinct()
        return qs

    def destroy(self, request, *args, **kwargs):
        memory = self.get_object()
        permanent = request.query_params.get("permanent") == "true"
        if permanent or memory.is_deleted:
            if memory.file:
                memory.file.delete(save=False)
            memory.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        memory.is_deleted = True
        memory.deleted_at = timezone.now()
        memory.save(update_fields=["is_deleted", "deleted_at"])
        return Response({"detail": "Memory moved to trash."}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        memory = get_object_or_404(Memory, pk=pk, user=request.user)
        memory.is_deleted = False
        memory.deleted_at = None
        memory.save(update_fields=["is_deleted", "deleted_at"])
        return Response(MemorySerializer(memory, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="toggle-favorite")
    def toggle_favorite(self, request, pk=None):
        memory = self.get_object()
        memory.is_favorite = not memory.is_favorite
        memory.save(update_fields=["is_favorite"])
        return Response({"id": memory.id, "is_favorite": memory.is_favorite})

    @action(detail=True, methods=["post"], url_path="toggle-archive")
    def toggle_archive(self, request, pk=None):
        memory = self.get_object()
        memory.is_archived = not memory.is_archived
        memory.save(update_fields=["is_archived"])
        return Response({"id": memory.id, "is_archived": memory.is_archived})

    @action(detail=True, methods=["post"], url_path="ai-summarize")
    def ai_summarize(self, request, pk=None):
        memory = self.get_object()
        source_text = memory.get_content_text() or memory.ocr_text or memory.description
        nlp = summarize_text(source_text)
        if nlp["summary"]:
            memory.ai_summary = nlp["summary"]
        if nlp["mood"]:
            memory.mood = nlp["mood"]
        if nlp["suggested_tags"]:
            memory.ai_suggested_tags = list(dict.fromkeys((memory.ai_suggested_tags or []) + nlp["suggested_tags"]))[:8]
        memory.embedding_vector = compute_embedding(memory.searchable_corpus())
        memory.save()
        return Response(MemorySerializer(memory, context={"request": request}).data)

    @action(detail=True, methods=["get", "post"], url_path="share")
    def share(self, request, pk=None):
        memory = self.get_object()
        if request.method == "GET":
            links = memory.share_links.filter(is_active=True).order_by("-created_at")
            return Response(ShareLinkSerializer(links, many=True).data)

        if not request.user.allow_memory_sharing:
            return Response(
                {"detail": "Memory sharing is disabled in your privacy settings."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = ShareLinkSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        link = serializer.save(memory=memory, created_by=request.user)
        return Response(ShareLinkSerializer(link).data, status=status.HTTP_201_CREATED)


class SemanticSearchView(APIView):
    """Natural-language AI semantic search across all user memories."""

    def get(self, request):
        query = request.query_params.get("q", "").strip()
        qs = (
            Memory.objects.filter(user=request.user, is_deleted=False)
            .select_related("collection")
            .prefetch_related("tags")
        )
        memories = list(qs)
        ranked = semantic_rank_memories(query, memories, limit=30)
        results = []
        for mem, score in ranked:
            item = MemorySerializer(mem, context={"request": request}).data
            item["relevance_score"] = score
            results.append(item)
        return Response({"query": query, "count": len(results), "results": results})


class OnThisDayView(APIView):
    """Memory Rewind – On This Day: flashbacks from the same month/day in previous years."""

    def get(self, request):
        date_str = request.query_params.get("date")
        if date_str:
            try:
                ref_date = date.fromisoformat(date_str)
            except ValueError:
                return Response({"detail": "Invalid date format. Use YYYY-MM-DD."}, status=400)
        else:
            ref_date = timezone.localdate()

        _generate_smart_notifications_for_user(request.user)

        qs = (
            Memory.objects.filter(
                user=request.user,
                is_deleted=False,
                captured_date__month=ref_date.month,
                captured_date__day=ref_date.day,
                captured_date__year__lt=ref_date.year,
            )
            .select_related("collection")
            .prefetch_related("tags")
            .order_by("-captured_date")
        )

        grouped: dict[int, list] = defaultdict(list)
        for mem in qs:
            years_ago = ref_date.year - mem.captured_date.year
            grouped[years_ago].append(MemorySerializer(mem, context={"request": request}).data)

        flashbacks = []
        for years_ago in sorted(grouped.keys()):
            label = "1 Year Ago" if years_ago == 1 else f"{years_ago} Years Ago"
            flashbacks.append(
                {
                    "years_ago": years_ago,
                    "label": label,
                    "year": ref_date.year - years_ago,
                    "memories": grouped[years_ago],
                }
            )

        return Response(
            {
                "reference_date": ref_date.isoformat(),
                "total_flashbacks": sum(len(g["memories"]) for g in flashbacks),
                "flashbacks": flashbacks,
            }
        )


class TimelineCalendarView(APIView):
    """Interactive chronological timeline and monthly calendar counts."""

    def get(self, request):
        today = timezone.localdate()
        year = int(request.query_params.get("year", today.year))
        month = int(request.query_params.get("month", today.month))
        day_filter = request.query_params.get("date")

        base_qs = (
            Memory.objects.filter(user=request.user, is_deleted=False, is_archived=False)
            .select_related("collection")
            .prefetch_related("tags")
        )

        month_qs = base_qs.filter(captured_date__year=year, captured_date__month=month)
        calendar_counts: dict[str, int] = defaultdict(int)
        for d in month_qs.values_list("captured_date", flat=True):
            calendar_counts[d.isoformat()] += 1

        if day_filter:
            timeline_qs = base_qs.filter(captured_date=day_filter).order_by("-created_at")
        else:
            timeline_qs = base_qs.order_by("-captured_date", "-created_at")[:60]

        return Response(
            {
                "year": year,
                "month": month,
                "calendar_counts": dict(calendar_counts),
                "memories": MemorySerializer(timeline_qs, many=True, context={"request": request}).data,
            }
        )


class DashboardStatsView(APIView):
    """Personalized dashboard metrics, counts, storage usage, recent memories, and monthly chart data."""

    def get(self, request):
        user = request.user
        _generate_smart_notifications_for_user(user)

        active_qs = Memory.objects.filter(user=user, is_deleted=False)
        type_counts_raw = active_qs.values("memory_type").annotate(count=Count("id"))
        type_counts = {row["memory_type"]: row["count"] for row in type_counts_raw}

        storage_used = active_qs.aggregate(total=Sum("file_size_bytes"))["total"] or 0
        recent_memories = active_qs.select_related("collection").prefetch_related("tags").order_by("-created_at")[:6]
        fav_collections = Collection.objects.filter(user=user, is_favorite=True)[:6]
        if not fav_collections:
            fav_collections = Collection.objects.filter(user=user)[:6]

        # Monthly memory activity for the past 12 months
        today = timezone.localdate()
        start_month = (today.replace(day=1) - timedelta(days=330)).replace(day=1)
        monthly_raw = (
            active_qs.filter(captured_date__gte=start_month)
            .annotate(month=TruncMonth("captured_date"))
            .values("month")
            .annotate(count=Count("id"))
            .order_by("month")
        )
        monthly_map = {row["month"].strftime("%Y-%m"): row["count"] for row in monthly_raw if row["month"]}
        monthly_activity = []
        cursor = start_month
        for _ in range(12):
            key = cursor.strftime("%Y-%m")
            monthly_activity.append(
                {
                    "month": cursor.strftime("%b %Y"),
                    "key": key,
                    "count": monthly_map.get(key, 0),
                }
            )
            # Advance one month
            if cursor.month == 12:
                cursor = date(cursor.year + 1, 1, 1)
            else:
                cursor = date(cursor.year, cursor.month + 1, 1)

        on_this_day_count = active_qs.filter(
            captured_date__month=today.month,
            captured_date__day=today.day,
            captured_date__year__lt=today.year,
        ).count()

        unread_notifications = Notification.objects.filter(user=user, is_read=False).count()
        upcoming_reminders = Reminder.objects.filter(user=user, is_completed=False).count()

        return Response(
            {
                "total_memories": active_qs.count(),
                "favorites_count": active_qs.filter(is_favorite=True).count(),
                "archived_count": active_qs.filter(is_archived=True).count(),
                "type_counts": {
                    "photo": type_counts.get("photo", 0),
                    "video": type_counts.get("video", 0),
                    "voice": type_counts.get("voice", 0),
                    "document": type_counts.get("document", 0),
                    "note": type_counts.get("note", 0),
                    "diary": type_counts.get("diary", 0),
                },
                "storage_used_bytes": storage_used,
                "storage_quota_bytes": user.storage_quota_bytes,
                "on_this_day_count": on_this_day_count,
                "unread_notifications": unread_notifications,
                "upcoming_reminders": upcoming_reminders,
                "recent_memories": MemorySerializer(recent_memories, many=True, context={"request": request}).data,
                "favorite_collections": CollectionSerializer(fav_collections, many=True).data,
                "monthly_activity": monthly_activity,
            }
        )


class ReminderViewSet(viewsets.ModelViewSet):
    serializer_class = ReminderSerializer
    permission_classes = (permissions.IsAuthenticated, IsOwnerOrAdmin)

    def get_queryset(self):
        return Reminder.objects.filter(user=self.request.user).select_related("memory")

    def perform_create(self, serializer):
        reminder = serializer.save(user=self.request.user)
        _generate_smart_notifications_for_user(self.request.user)
        return reminder


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer

    def get_queryset(self):
        _generate_smart_notifications_for_user(self.request.user)
        return Notification.objects.filter(user=self.request.user)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        notif = get_object_or_404(Notification, pk=pk, user=request.user)
        notif.is_read = True
        notif.save(update_fields=["is_read"])
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=["post"], url_path="mark-all-read")
    def mark_all_read(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"detail": "All notifications marked as read."})


class ShareLinkDetailView(APIView):
    """Revoke or delete an existing share link owned by the user."""

    def delete(self, request, pk):
        link = get_object_or_404(ShareLink, pk=pk, created_by=request.user)
        link.is_active = False
        link.save(update_fields=["is_active"])
        return Response({"detail": "Share link revoked."})


class SharedMemoryPublicView(APIView):
    """Public permission-controlled viewer endpoint for a shared memory token."""

    permission_classes = (permissions.AllowAny,)

    def get(self, request, token):
        link = get_object_or_404(ShareLink.objects.select_related("memory", "memory__collection"), token=token)
        if not link.is_accessible:
            return Response({"detail": "This share link has expired or been revoked."}, status=410)

        if link.passcode_hash:
            provided = request.query_params.get("passcode", "")
            if not provided or not check_password(provided, link.passcode_hash):
                return Response(
                    {"requires_passcode": True, "detail": "Passcode required to view this memory."},
                    status=401,
                )

        link.view_count += 1
        link.save(update_fields=["view_count"])

        mem = link.memory
        file_url = None
        if mem.file:
            file_url = request.build_absolute_uri(mem.file.url)

        return Response(
            {
                "permission": link.permission,
                "expires_at": link.expires_at,
                "view_count": link.view_count,
                "memory": {
                    "id": mem.id,
                    "title": mem.title,
                    "memory_type": mem.memory_type,
                    "description": mem.description,
                    "content_text": mem.get_content_text(),
                    "captured_date": mem.captured_date,
                    "location": mem.location,
                    "mood": mem.mood,
                    "ai_caption": mem.ai_caption,
                    "ai_summary": mem.ai_summary,
                    "collection_name": mem.collection.name if mem.collection else None,
                    "tag_names": list(mem.tags.values_list("name", flat=True)),
                    "file_url": file_url,
                    "original_filename": mem.original_filename if link.permission == ShareLink.Permission.DOWNLOAD else "",
                },
            }
        )


class BackupExportView(APIView):
    """Exports the user's collections, memories (decrypted metadata/text), and reminders as JSON."""

    def get(self, request):
        user = request.user
        collections = list(Collection.objects.filter(user=user).values("name", "description", "color", "icon", "is_favorite"))
        reminders = list(
            Reminder.objects.filter(user=user).values(
                "title", "notes", "category", "remind_date", "recurrence", "notify_days_before", "is_completed"
            )
        )
        memories_payload = []
        for mem in Memory.objects.filter(user=user, is_deleted=False).select_related("collection").prefetch_related("tags"):
            memories_payload.append(
                {
                    "title": mem.title,
                    "memory_type": mem.memory_type,
                    "description": mem.description,
                    "content_text": mem.get_content_text(),
                    "is_encrypted": mem.is_encrypted,
                    "collection_name": mem.collection.name if mem.collection else None,
                    "tags": list(mem.tags.values_list("name", flat=True)),
                    "captured_date": mem.captured_date.isoformat(),
                    "location": mem.location,
                    "mood": mem.mood,
                    "is_favorite": mem.is_favorite,
                    "is_archived": mem.is_archived,
                    "ai_caption": mem.ai_caption,
                    "ai_summary": mem.ai_summary,
                    "ocr_text": mem.ocr_text,
                }
            )

        backup = {
            "exported_at": timezone.now().isoformat(),
            "user_email": user.email,
            "collections": collections,
            "reminders": reminders,
            "memories": memories_payload,
        }
        if request.query_params.get("download") == "true":
            resp = HttpResponse(json.dumps(backup, indent=2, default=str), content_type="application/json")
            resp["Content-Disposition"] = f'attachment; filename="digital-memory-vault-backup-{timezone.localdate()}.json"'
            return resp
        return Response(backup)


class BackupRestoreView(APIView):
    """Restores collections, memories, and reminders from an exported vault JSON backup."""

    def post(self, request):
        user = request.user
        payload = request.data
        if isinstance(payload, dict) and "backup" in payload:
            payload = payload["backup"]
        if not isinstance(payload, dict):
            return Response({"detail": "Invalid backup JSON payload."}, status=400)

        restored_collections = 0
        restored_memories = 0
        restored_reminders = 0

        collection_map: dict[str, Collection] = {c.name: c for c in Collection.objects.filter(user=user)}
        for col_data in payload.get("collections", []):
            name = (col_data.get("name") or "").strip()
            if not name:
                continue
            col, created = Collection.objects.get_or_create(
                user=user,
                name=name,
                defaults={
                    "description": col_data.get("description", ""),
                    "color": col_data.get("color", "#6366f1"),
                    "icon": col_data.get("icon", "folder"),
                    "is_favorite": bool(col_data.get("is_favorite", False)),
                },
            )
            collection_map[name] = col
            if created:
                restored_collections += 1

        for mem_data in payload.get("memories", []):
            title = (mem_data.get("title") or "").strip()
            if not title:
                continue
            raw_date = mem_data.get("captured_date")
            try:
                cap_date = date.fromisoformat(str(raw_date)[:10]) if raw_date else timezone.localdate()
            except ValueError:
                cap_date = timezone.localdate()
            exists = Memory.objects.filter(user=user, title=title, captured_date=cap_date, is_deleted=False).exists()
            if exists:
                continue
            col_name = mem_data.get("collection_name")
            col = collection_map.get(col_name) if col_name else None
            mem = Memory(
                user=user,
                collection=col,
                title=title,
                memory_type=mem_data.get("memory_type", "note"),
                description=mem_data.get("description", ""),
                captured_date=cap_date,
                location=mem_data.get("location", ""),
                mood=mem_data.get("mood", ""),
                is_favorite=bool(mem_data.get("is_favorite", False)),
                is_archived=bool(mem_data.get("is_archived", False)),
                ai_caption=mem_data.get("ai_caption", ""),
                ai_summary=mem_data.get("ai_summary", ""),
                ocr_text=mem_data.get("ocr_text", ""),
            )
            mem.set_content_text(
                mem_data.get("content_text", ""),
                encrypt=bool(mem_data.get("is_encrypted", user.encrypt_sensitive_notes)),
            )
            mem.save()
            tag_objs = []
            for t in mem_data.get("tags", []):
                clean = str(t).strip().lower()
                if clean:
                    tag_obj, _ = Tag.objects.get_or_create(user=user, name=clean)
                    tag_objs.append(tag_obj)
            if tag_objs:
                mem.tags.set(tag_objs)
            mem.embedding_vector = compute_embedding(mem.searchable_corpus())
            mem.save(update_fields=["embedding_vector"])
            restored_memories += 1

        for rem_data in payload.get("reminders", []):
            title = (rem_data.get("title") or "").strip()
            r_date = rem_data.get("remind_date")
            if not title or not r_date:
                continue
            _, created = Reminder.objects.get_or_create(
                user=user,
                title=title,
                remind_date=r_date,
                defaults={
                    "notes": rem_data.get("notes", ""),
                    "category": rem_data.get("category", "occasion"),
                    "recurrence": rem_data.get("recurrence", "yearly"),
                    "notify_days_before": int(rem_data.get("notify_days_before", 1)),
                    "is_completed": bool(rem_data.get("is_completed", False)),
                },
            )
            if created:
                restored_reminders += 1

        return Response(
            {
                "detail": "Vault backup restored successfully.",
                "restored": {
                    "collections": restored_collections,
                    "memories": restored_memories,
                    "reminders": restored_reminders,
                },
            }
        )
