from django.contrib import admin
from .models import Collection, Memory, Notification, Reminder, ShareLink, Tag


@admin.register(Collection)
class CollectionAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "is_favorite", "created_at")


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ("name", "user")


@admin.register(Memory)
class MemoryAdmin(admin.ModelAdmin):
    list_display = ("title", "user", "memory_type", "captured_date", "is_favorite", "is_archived", "is_deleted")
    list_filter = ("memory_type", "is_favorite", "is_archived", "is_deleted")


@admin.register(ShareLink)
class ShareLinkAdmin(admin.ModelAdmin):
    list_display = ("memory", "permission", "is_active", "view_count", "expires_at")


@admin.register(Reminder)
class ReminderAdmin(admin.ModelAdmin):
    list_display = ("title", "user", "category", "remind_date", "recurrence", "is_completed")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("title", "user", "kind", "is_read", "created_at")
