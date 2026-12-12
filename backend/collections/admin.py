from django.contrib import admin
from .models import Collection


@admin.register(Collection)
class CollectionAdmin(admin.ModelAdmin):
    list_display = ("name", "category_type", "user", "is_favorite", "created_at")
    list_filter = ("category_type", "is_favorite")
    search_fields = ("name", "user__email")
