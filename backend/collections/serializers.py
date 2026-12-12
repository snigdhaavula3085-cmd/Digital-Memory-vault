from rest_framework import serializers
from .models import Collection


class CollectionSerializer(serializers.ModelSerializer):
    memory_count = serializers.SerializerMethodField()
    cover_image_url = serializers.SerializerMethodField()

    class Meta:
        model = Collection
        fields = (
            "id",
            "name",
            "category_type",
            "description",
            "color",
            "icon",
            "is_favorite",
            "memory_count",
            "cover_image_url",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at", "memory_count", "cover_image_url")

    def get_memory_count(self, obj) -> int:
        return obj.memories.filter(is_deleted=False).count()

    def get_cover_image_url(self, obj) -> str | None:
        latest_photo = (
            obj.memories.filter(is_deleted=False, memory_type="photo")
            .exclude(file="")
            .order_by("-captured_date", "-created_at")
            .first()
        )
        if not latest_photo or not latest_photo.file:
            return None
        request = self.context.get("request")
        url = latest_photo.file.url
        return request.build_absolute_uri(url) if request else url
