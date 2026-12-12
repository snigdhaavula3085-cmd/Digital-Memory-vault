from django.contrib import admin
from .models import Memory, ShareLink, Tag


@admin.register(Memory)
class MemoryAdmin(admin.ModelAdmin):
    list_display = ("title", "memory_type", "user", "captured_date", "is_favorite", "is_archived", "is_deleted")
    list_filter = ("memory_type", "is_favorite", "is_archived", "is_deleted")
    search_fields = ("title", "description", "location", "user__email")


admin.site.register(Tag)
admin.site.register(ShareLink)
