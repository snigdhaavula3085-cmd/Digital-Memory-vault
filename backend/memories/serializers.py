from django.contrib.auth.hashers import make_password
from django.db.models import Sum
from rest_framework import serializers

from .ai_engine import enrich_memory_ai
from .models import Collection, Memory, Notification, Reminder, ShareLink, Tag
from .storage import validate_uploaded_file


class CollectionSerializer(serializers.ModelSerializer):
    memory_count = serializers.SerializerMethodField()

    class Meta:
        model = Collection
        fields = ("id", "name", "description", "color", "icon", "is_favorite", "memory_count", "created_at")
        read_only_fields = ("id", "created_at", "memory_count")

    def get_memory_count(self, obj) -> int:
        return obj.memories.filter(is_deleted=False).count()


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ("id", "name")


class MemorySerializer(serializers.ModelSerializer):
    tags = serializers.ListField(
        child=serializers.CharField(max_length=64),
        write_only=True,
        required=False,
    )
    tag_names = serializers.SerializerMethodField(read_only=True)
    collection_name = serializers.CharField(source="collection.name", read_only=True)
    collection_color = serializers.CharField(source="collection.color", read_only=True)
    content_text = serializers.CharField(required=False, allow_blank=True)
    file_url = serializers.SerializerMethodField(read_only=True)
    encrypt_content = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = Memory
        fields = (
            "id",
            "title",
            "memory_type",
            "description",
            "content_text",
            "encrypt_content",
            "is_encrypted",
            "file",
            "file_url",
            "original_filename",
            "mime_type",
            "file_size_bytes",
            "collection",
            "collection_name",
            "collection_color",
            "tags",
            "tag_names",
            "captured_date",
            "location",
            "mood",
            "is_favorite",
            "is_archived",
            "is_deleted",
            "ai_caption",
            "ai_summary",
            "ocr_text",
            "ai_suggested_tags",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "is_encrypted",
            "original_filename",
            "mime_type",
            "file_size_bytes",
            "ai_caption",
            "ai_summary",
            "ocr_text",
            "ai_suggested_tags",
            "created_at",
            "updated_at",
        )

    def get_tag_names(self, obj) -> list[str]:
        return list(obj.tags.values_list("name", flat=True))

    def get_file_url(self, obj) -> str | None:
        if not obj.file:
            return None
        request = self.context.get("request")
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["content_text"] = instance.get_content_text()
        return data

    def _sync_tags(self, memory: Memory, user, tag_list: list[str] | None):
        if tag_list is None:
            return
        tag_objs = []
        for raw_name in tag_list:
            clean = raw_name.strip().lower()
            if clean:
                tag_obj, _ = Tag.objects.get_or_create(user=user, name=clean)
                tag_objs.append(tag_obj)
        memory.tags.set(tag_objs)

    def _check_quota(self, user, incoming_bytes: int):
        used = (
            Memory.objects.filter(user=user, is_deleted=False).aggregate(total=Sum("file_size_bytes"))["total"]
            or 0
        )
        if used + incoming_bytes > user.storage_quota_bytes:
            raise serializers.ValidationError("Storage quota exceeded. Please free space or archive/delete old files.")

    def create(self, validated_data):
        request = self.context["request"]
        user = request.user
        tag_list = validated_data.pop("tags", [])
        plaintext_content = validated_data.pop("content_text", "")
        encrypt_flag = validated_data.pop("encrypt_content", None)
        uploaded_file = validated_data.get("file")

        if encrypt_flag is None:
            encrypt_flag = bool(
                user.encrypt_sensitive_notes and validated_data.get("memory_type") in ("diary", "note")
            )

        if uploaded_file is not None:
            _, size_bytes, mime_type = validate_uploaded_file(uploaded_file, validated_data.get("memory_type"))
            self._check_quota(user, size_bytes)
            validated_data["original_filename"] = uploaded_file.name
            validated_data["file_size_bytes"] = size_bytes
            validated_data["mime_type"] = mime_type

        collection = validated_data.get("collection")
        if collection and collection.user_id != user.id:
            raise serializers.ValidationError({"collection": "Invalid collection."})

        memory = Memory(user=user, **validated_data)
        memory.set_content_text(plaintext_content, encrypt=encrypt_flag)
        memory.save()
        self._sync_tags(memory, user, tag_list)

        enrich_memory_ai(memory, uploaded_file=uploaded_file, run_ai=user.auto_ai_enrichment)
        memory.save()
        return memory

    def update(self, instance, validated_data):
        user = self.context["request"].user
        tag_list = validated_data.pop("tags", None)
        plaintext_content = validated_data.pop("content_text", None)
        encrypt_flag = validated_data.pop("encrypt_content", None)
        uploaded_file = validated_data.get("file")

        if uploaded_file is not None:
            _, size_bytes, mime_type = validate_uploaded_file(
                uploaded_file, validated_data.get("memory_type", instance.memory_type)
            )
            self._check_quota(user, max(0, size_bytes - instance.file_size_bytes))
            instance.original_filename = uploaded_file.name
            instance.file_size_bytes = size_bytes
            instance.mime_type = mime_type

        collection = validated_data.get("collection")
        if collection and collection.user_id != user.id:
            raise serializers.ValidationError({"collection": "Invalid collection."})

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if plaintext_content is not None:
            use_encrypt = instance.is_encrypted if encrypt_flag is None else encrypt_flag
            instance.set_content_text(plaintext_content, encrypt=use_encrypt)
        elif encrypt_flag is not None and encrypt_flag != instance.is_encrypted:
            instance.set_content_text(instance.get_content_text(), encrypt=encrypt_flag)

        instance.save()
        self._sync_tags(instance, user, tag_list)

        enrich_memory_ai(instance, uploaded_file=uploaded_file, run_ai=user.auto_ai_enrichment)
        instance.save()
        return instance


class ShareLinkSerializer(serializers.ModelSerializer):
    passcode = serializers.CharField(write_only=True, required=False, allow_blank=True)
    has_passcode = serializers.SerializerMethodField()
    memory_title = serializers.CharField(source="memory.title", read_only=True)

    class Meta:
        model = ShareLink
        fields = (
            "id",
            "memory",
            "memory_title",
            "token",
            "permission",
            "passcode",
            "has_passcode",
            "expires_at",
            "is_active",
            "view_count",
            "created_at",
        )
        read_only_fields = ("id", "memory", "token", "view_count", "created_at", "has_passcode", "memory_title")

    def get_has_passcode(self, obj) -> bool:
        return bool(obj.passcode_hash)

    def create(self, validated_data):
        passcode = validated_data.pop("passcode", "").strip()
        validated_data["token"] = ShareLink.generate_token()
        if passcode:
            validated_data["passcode_hash"] = make_password(passcode)
        return super().create(validated_data)


class ReminderSerializer(serializers.ModelSerializer):
    memory_title = serializers.CharField(source="memory.title", read_only=True)

    class Meta:
        model = Reminder
        fields = (
            "id",
            "memory",
            "memory_title",
            "title",
            "notes",
            "category",
            "remind_date",
            "recurrence",
            "notify_days_before",
            "is_completed",
            "created_at",
        )
        read_only_fields = ("id", "created_at", "memory_title")


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ("id", "memory", "reminder", "kind", "title", "message", "is_read", "created_at")
        read_only_fields = ("id", "memory", "reminder", "kind", "title", "message", "created_at")
