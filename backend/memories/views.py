import calendar
from collections import defaultdict
from datetime import date
import json

from django.contrib.auth.hashers import check_password
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsOwner
from ai_services.services import analyze_image, compute_embedding, summarize_text
from collections.models import Collection
from notifications.services import generate_smart_notifications_for_user
from reminders.models import Reminder
from .models import Memory, ShareLink, Tag
from .serializers import MemorySerializer, ShareLinkSerializer, TagSerializer


class TagListView(generics.ListAPIView):
    serializer_class = TagSerializer

    def get_queryset(self):
        return Tag.objects.filter(user=self.request.user)


class MemoryViewSet(viewsets.ModelViewSet):
    serializer_class = MemorySerializer
    permission_classes = (permissions.IsAuthenticated, IsOwner)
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
                qs = qs.filter(memory_type="audio" if mem_type == "voice" else mem_type)

            collection_id = self.request.query_params.get("collection")
            if collection_id:
                qs = qs.filter(collection_id=collection_id)

            tag = self.request.query_params.get("tag")
            if tag:
                qs = qs.filter(tags__name__iexact=tag.strip())

            category = self.request.query_params.get("category")
            if category:
                qs = qs.filter(category__iexact=category.strip())

            favorite = self.request.query_params.get("favorite")
            if favorite == "true":
                qs = qs.filter(is_favorite=True)

            date_from = self.request.query_params.get("date_from")
            if date_from:
                qs = qs.filter(captured_date__gte=date_from)
            date_to = self.request.query_params.get("date_to")
            if date_to:
                qs = qs.filter(captured_date__lte=date_to)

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

            allowed_orders = {
                "-captured_date": ("-captured_date", "-created_at"),
                "captured_date": ("captured_date", "created_at"),
                "-created_at": ("-created_at",),
                "created_at": ("created_at",),
                "title": ("title",),
                "-title": ("-title",),
            }
            ordering = self.request.query_params.get("ordering", "-captured_date")
            qs = qs.order_by(*allowed_orders.get(ordering, ("-captured_date", "-created_at")))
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

    @action(detail=True, methods=["post"], url_path="toggle-rewind-hide")
    def toggle_rewind_hide(self, request, pk=None):
        memory = self.get_object()
        memory.is_hidden_from_rewind = not memory.is_hidden_from_rewind
        memory.save(update_fields=["is_hidden_from_rewind"])
        return Response({"id": memory.id, "is_hidden_from_rewind": memory.is_hidden_from_rewind})

    @action(detail=True, methods=["post"], url_path="ai-summarize")
    def ai_summarize(self, request, pk=None):
        memory = self.get_object()
        source_text = memory.get_content_text() or memory.ocr_text or memory.description
        nlp = summarize_text(source_text)
        if nlp["summary"]:
            memory.ai_summary = nlp["summary"]
        if nlp["mood"] and not memory.mood:
            memory.mood = nlp["mood"]
        if nlp["suggested_tags"]:
            memory.ai_suggested_tags = list(dict.fromkeys((memory.ai_suggested_tags or []) + nlp["suggested_tags"]))[:8]
        memory.embedding_vector = compute_embedding(memory.searchable_corpus())
        memory.save()
        return Response(MemorySerializer(memory, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="ai-describe")
    def ai_describe(self, request, pk=None):
        memory = self.get_object()
        if not memory.file:
            return Response({"detail": "No image file attached to this memory."}, status=400)
        with memory.file.open("rb") as f:
            info = analyze_image(f, title=memory.title, location=memory.location, mime_type=memory.mime_type or "image/jpeg")
        if info["caption"]:
            memory.ai_caption = info["caption"]
            memory.ai_model_info = info.get("provider", "local")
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


class OnThisDayView(APIView):
    """Memory Rewind – On This Day: flashbacks from previous years with leap-year handling."""

    def get(self, request):
        date_str = request.query_params.get("date")
        if date_str:
            try:
                ref_date = date.fromisoformat(date_str)
            except ValueError:
                return Response({"detail": "Invalid date format. Use YYYY-MM-DD."}, status=400)
        else:
            ref_date = timezone.localdate()

        include_hidden = request.query_params.get("include_hidden") == "true"
        generate_smart_notifications_for_user(request.user)

        date_filter = Q(captured_date__month=ref_date.month, captured_date__day=ref_date.day)
        # Handle Feb 29 memories during non-leap years on Feb 28
        if ref_date.month == 2 and ref_date.day == 28 and not calendar.isleap(ref_date.year):
            date_filter |= Q(captured_date__month=2, captured_date__day=29)

        qs = (
            Memory.objects.filter(
                date_filter,
                user=request.user,
                is_deleted=False,
                captured_date__year__lt=ref_date.year,
            )
            .select_related("collection")
            .prefetch_related("tags")
            .order_by("-captured_date")
        )
        if not include_hidden:
            qs = qs.filter(is_hidden_from_rewind=False)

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

        hidden_count = Memory.objects.filter(
            date_filter,
            user=request.user,
            is_deleted=False,
            is_hidden_from_rewind=True,
            captured_date__year__lt=ref_date.year,
        ).count()

        return Response(
            {
                "reference_date": ref_date.isoformat(),
                "total_flashbacks": sum(len(g["memories"]) for g in flashbacks),
                "hidden_count": hidden_count,
                "flashbacks": flashbacks,
            }
        )


class TimelineCalendarView(APIView):
    """Interactive chronological timeline and monthly calendar counts."""

    def get(self, request):
        today = timezone.localdate()
        try:
            year = int(request.query_params.get("year", today.year))
            month = int(request.query_params.get("month", today.month))
        except ValueError:
            return Response({"detail": "Invalid year or month."}, status=400)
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
            timeline_qs = base_qs.order_by("-captured_date", "-created_at")[:80]

        return Response(
            {
                "year": year,
                "month": month,
                "calendar_counts": dict(calendar_counts),
                "memories": MemorySerializer(timeline_qs, many=True, context={"request": request}).data,
            }
        )


class ShareLinkDetailView(APIView):
    """Revoke an existing share link owned by the user."""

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
        file_url = request.build_absolute_uri(mem.file.url) if mem.file else None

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
    """Exports the user's collections, memories, and reminders as JSON."""

    def get(self, request):
        user = request.user
        collections = list(
            Collection.objects.filter(user=user).values("name", "category_type", "description", "color", "icon", "is_favorite")
        )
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
                    "captured_time": mem.captured_time.isoformat() if mem.captured_time else None,
                    "location": mem.location,
                    "category": mem.category,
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
                    "category_type": col_data.get("category_type", "custom"),
                    "description": col_data.get("description", ""),
                    "color": col_data.get("color", "#4f46e5"),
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
            if Memory.objects.filter(user=user, title=title, captured_date=cap_date, is_deleted=False).exists():
                continue
            col_name = mem_data.get("collection_name")
            col = collection_map.get(col_name) if col_name else None
            mem = Memory(
                user=user,
                collection=col,
                title=title,
                memory_type="audio" if mem_data.get("memory_type") == "voice" else mem_data.get("memory_type", "note"),
                description=mem_data.get("description", ""),
                captured_date=cap_date,
                location=mem_data.get("location", ""),
                category=mem_data.get("category", ""),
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
                    "category": rem_data.get("category", "event"),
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
