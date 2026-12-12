import secrets
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    """Custom user model with RBAC roles, storage quota, and vault privacy settings."""

    class Role(models.TextChoices):
        USER = "USER", "User"
        ADMIN = "ADMIN", "Admin"

    class ThemePreference(models.TextChoices):
        LIGHT = "light", "Light"
        DARK = "dark", "Dark"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.USER)
    bio = models.TextField(blank=True, default="")
    phone = models.CharField(max_length=32, blank=True, default="")
    location = models.CharField(max_length=120, blank=True, default="")
    avatar = models.ImageField(upload_to="avatars/", null=True, blank=True)
    theme_preference = models.CharField(max_length=10, choices=ThemePreference.choices, default=ThemePreference.LIGHT)
    storage_quota_bytes = models.BigIntegerField(default=settings.DEFAULT_STORAGE_QUOTA_BYTES)

    # Two-Factor Authentication (TOTP)
    two_factor_enabled = models.BooleanField(default=False)
    two_factor_secret = models.CharField(max_length=64, blank=True, default="")

    # Privacy, Notification & AI Preferences
    encrypt_sensitive_notes = models.BooleanField(default=True)
    allow_memory_sharing = models.BooleanField(default=True)
    enable_on_this_day_notifications = models.BooleanField(default=True)
    enable_reminder_notifications = models.BooleanField(default=True)
    enable_email_notifications = models.BooleanField(default=False)
    auto_ai_enrichment = models.BooleanField(default=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    def __str__(self) -> str:
        return f"{self.email} ({self.role})"


class PasswordResetToken(models.Model):
    """Time-limited token for self-service password recovery."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reset_tokens")
    token = models.CharField(max_length=64, unique=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    @classmethod
    def create_for_user(cls, user, ttl_minutes: int = 30):
        return cls.objects.create(
            user=user,
            token=secrets.token_urlsafe(32),
            expires_at=timezone.now() + timezone.timedelta(minutes=ttl_minutes),
        )

    @property
    def is_valid(self) -> bool:
        return self.used_at is None and timezone.now() < self.expires_at
