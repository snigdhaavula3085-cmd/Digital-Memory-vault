from django.contrib import admin
from .models import Reminder


@admin.register(Reminder)
class ReminderAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "remind_date", "recurrence", "user", "is_completed")
    list_filter = ("category", "recurrence", "is_completed")
    search_fields = ("title", "user__email")
