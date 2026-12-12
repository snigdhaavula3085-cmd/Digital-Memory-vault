from django.conf import settings
from django.db import models


class Reminder(models.Model):
    """Smart reminder for birthdays, anniversaries, personal events, and custom milestones."""

    class Category(models.TextChoices):
        BIRTHDAY = "birthday", "Birthday"
        ANNIVERSARY = "anniversary", "Anniversary"
        FAMILY = "family", "Family Occasion"
        FRIENDS = "friends", "Friends' Special Day"
        COLLEGE = "college", "College Event"
        MILESTONE = "milestone", "Personal Milestone"
        EVENT = "event", "Personal Event"
        REUNION = "reunion", "Reunion"
        CUSTOM = "custom", "Custom Occasion"

    class Recurrence(models.TextChoices):
        NONE = "none", "One-time"
        DAILY = "daily", "Daily"
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reminders")
    memory = models.ForeignKey(
        "memories.Memory", on_delete=models.SET_NULL, null=True, blank=True, related_name="reminders"
    )
    title = models.CharField(max_length=200)
    notes = models.TextField(blank=True, default="")
    category = models.CharField(max_length=24, choices=Category.choices, default=Category.EVENT)
    remind_date = models.DateField(db_index=True)
    remind_time = models.TimeField(null=True, blank=True)
    recurrence = models.CharField(max_length=16, choices=Recurrence.choices, default=Recurrence.YEARLY)
    notify_days_before = models.PositiveSmallIntegerField(default=1)
    send_email = models.BooleanField(default=False)
    is_completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["remind_date", "title"]

    def __str__(self) -> str:
        return f"{self.title} ({self.remind_date})"
