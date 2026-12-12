from django.conf import settings
from django.db import models


class Collection(models.Model):
    """User-defined collection or category (Childhood, Family, Friends, College, Travel, Custom)."""

    class CategoryType(models.TextChoices):
        CHILDHOOD = "childhood", "Childhood"
        FAMILY = "family", "Family"
        FRIENDS = "friends", "Friends"
        COLLEGE = "college", "College"
        TRAVEL = "travel", "Travel"
        BIRTHDAYS = "birthdays", "Birthdays"
        CUSTOM = "custom", "Custom"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="collections")
    name = models.CharField(max_length=120)
    category_type = models.CharField(max_length=24, choices=CategoryType.choices, default=CategoryType.CUSTOM)
    description = models.TextField(blank=True, default="")
    color = models.CharField(max_length=20, default="#4f46e5")
    icon = models.CharField(max_length=40, default="folder")
    is_favorite = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("user", "name")
        ordering = ["-is_favorite", "name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.user.email})"
