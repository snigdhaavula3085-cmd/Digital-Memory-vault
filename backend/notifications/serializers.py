from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ("id", "memory", "reminder", "kind", "title", "message", "is_read", "email_sent", "created_at")
        read_only_fields = ("id", "memory", "reminder", "kind", "title", "message", "email_sent", "created_at")
