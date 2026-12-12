from django.contrib import admin
from .models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("title", "kind", "user", "is_read", "email_sent", "created_at")
    list_filter = ("kind", "is_read", "email_sent")
    search_fields = ("title", "user__email")
