from django.conf import settings
from django.db import models


class Notification(models.Model):
    """In-app and optional email notifications for On This Day flashbacks and Smart Reminders."""

    class Kind(models.TextChoices):
        ON_THIS_DAY = "on_this_day", "On This Day"
        REMINDER = "reminder", "Smart Reminder"
        SYSTEM = "system", "System"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    memory = models.ForeignKey("memories.Memory", on_delete=models.SET_NULL, null=True, blank=True)
    reminder = models.ForeignKey("reminders.Reminder", on_delete=models.SET_NULL, null=True, blank=True)
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.SYSTEM)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    email_sent = models.BooleanField(default=False)
    dedupe_key = models.CharField(max_length=160, blank=True, default="", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"[{self.kind}] {self.title}"
