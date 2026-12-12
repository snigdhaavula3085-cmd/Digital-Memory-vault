from django.utils import timezone
from rest_framework import serializers

from .models import Reminder
from .services import next_occurrence


class ReminderSerializer(serializers.ModelSerializer):
    memory_title = serializers.CharField(source="memory.title", read_only=True)
    next_occurrence_date = serializers.SerializerMethodField()
    days_until = serializers.SerializerMethodField()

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
            "remind_time",
            "recurrence",
            "notify_days_before",
            "send_email",
            "is_completed",
            "next_occurrence_date",
            "days_until",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at", "memory_title", "next_occurrence_date", "days_until")

    def validate_memory(self, value):
        request = self.context.get("request")
        if value and request and value.user_id != request.user.id:
            raise serializers.ValidationError("Cannot link a reminder to another user's memory.")
        return value

    def get_next_occurrence_date(self, obj) -> str:
        today = timezone.localdate()
        return next_occurrence(obj, today).isoformat()

    def get_days_until(self, obj) -> int:
        today = timezone.localdate()
        return (next_occurrence(obj, today) - today).days
