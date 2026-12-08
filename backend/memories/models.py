import secrets
from django.conf import settings
from django.db import models
from django.utils import timezone
from .encryption import decrypt_text, encrypt_text


def memory_upload_path(instance, filename: str) -> str:
    return f"vault/user_{instance.user_id}/{instance.memory_type}/{filename}"


class Collection(models.Model):
    """User-defined album/category such as Birthdays, Family Moments, Travel Experiences."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="collections")
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True, default="")
    color = models.CharField(max_length=20, default="#6366f1")
    icon = models.CharField(max_length=40, default="folder")
    is_favorite = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "name")
        ordering = ["-is_favorite", "name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.user.email})"


class Tag(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tags")
    name = models.CharField(max_length=64)

    class Meta:
        unique_together = ("user", "name")
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Memory(models.Model):
    """Central personal memory record supporting multimedia, notes, diaries, AI enrichment, and encryption."""

    class MemoryType(models.TextChoices):
        PHOTO = "photo", "Photograph"
        VIDEO = "video", "Video"
        VOICE = "voice", "Voice Recording"
        NOTE = "note", "Personal Note"
        DIARY = "diary", "Diary Entry"
        DOCUMENT = "document", "Document"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="memories")
    collection = models.ForeignKey(
        Collection, on_delete=models.SET_NULL, null=True, blank=True, related_name="memories"
    )
    tags = models.ManyToManyField(Tag, blank=True, related_name="memories")

    title = models.CharField(max_length=255)
    memory_type = models.CharField(max_length=20, choices=MemoryType.choices, default=MemoryType.NOTE)

    # Stored plaintext or encrypted ciphertext when is_encrypted=True
    description = models.TextField(blank=True, default="")
    content_text = models.TextField(blank=True, default="")
    is_encrypted = models.BooleanField(default=False)

    file = models.FileField(upload_to=memory_upload_path, null=True, blank=True)
    original_filename = models.CharField(max_length=255, blank=True, default="")
    mime_type = models.CharField(max_length=120, blank=True, default="")
    file_size_bytes = models.BigIntegerField(default=0)

    # Capture / event metadata
    captured_date = models.DateField(default=timezone.localdate, db_index=True)
    location = models.CharField(max_length=180, blank=True, default="")
    mood = models.CharField(max_length=60, blank=True, default="")

    # Organization & lifecycle
    is_favorite = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    # AI-extracted & enriched fields
    ai_caption = models.TextField(blank=True, default="")
    ai_summary = models.TextField(blank=True, default="")
    ocr_text = models.TextField(blank=True, default="")
    ai_suggested_tags = models.JSONField(default=list, blank=True)
    embedding_vector = models.JSONField(default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-captured_date", "-created_at"]

    def set_content_text(self, plaintext: str, encrypt: bool = False):
        self.is_encrypted = encrypt and bool(plaintext)
        self.content_text = encrypt_text(plaintext) if self.is_encrypted else plaintext

    def get_content_text(self) -> str:
        if self.is_encrypted and self.content_text:
            return decrypt_text(self.content_text)
        return self.content_text

    def searchable_corpus(self) -> str:
        tag_names = " ".join(self.tags.values_list("name", flat=True))
        suggested = " ".join(self.ai_suggested_tags or [])
        col_name = self.collection.name if self.collection else ""
        month_name = self.captured_date.strftime("%B %Y") if self.captured_date else ""
        return " ".join(
            part
            for part in [
                self.title,
                self.description,
                self.get_content_text(),
                self.ai_caption,
                self.ai_summary,
                self.ocr_text,
                self.location,
                self.mood,
                self.memory_type,
                col_name,
                tag_names,
                suggested,
                month_name,
            ]
            if part
        )

    def __str__(self) -> str:
        return f"{self.title} ({self.memory_type})"


class ShareLink(models.Model):
    """Permission-controlled secure sharing link for a single memory."""

    class Permission(models.TextChoices):
        VIEW = "view", "View Only"
        DOWNLOAD = "download", "View & Download"

    memory = models.ForeignKey(Memory, on_delete=models.CASCADE, related_name="share_links")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="share_links")
    token = models.CharField(max_length=64, unique=True, db_index=True)
    permission = models.CharField(max_length=16, choices=Permission.choices, default=Permission.VIEW)
    passcode_hash = models.CharField(max_length=128, blank=True, default="")
    expires_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    view_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def generate_token(cls) -> str:
        return secrets.token_urlsafe(24)

    @property
    def is_accessible(self) -> bool:
        if not self.is_active or self.memory.is_deleted:
            return False
        if self.expires_at and timezone.now() >= self.expires_at:
            return False
        return True


class Reminder(models.Model):
    """Smart reminder for birthdays, anniversaries, reunions, and personal milestones."""

    class Category(models.TextChoices):
        BIRTHDAY = "birthday", "Birthday"
        ANNIVERSARY = "anniversary", "Anniversary"
        REUNION = "reunion", "Reunion"
        EVENT = "event", "Important Event"
        OCCASION = "occasion", "Personal Occasion"

    class Recurrence(models.TextChoices):
        NONE = "none", "One-time"
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reminders")
    memory = models.ForeignKey(Memory, on_delete=models.SET_NULL, null=True, blank=True, related_name="reminders")
    title = models.CharField(max_length=200)
    notes = models.TextField(blank=True, default="")
    category = models.CharField(max_length=24, choices=Category.choices, default=Category.OCCASION)
    remind_date = models.DateField(db_index=True)
    recurrence = models.CharField(max_length=16, choices=Recurrence.choices, default=Recurrence.YEARLY)
    notify_days_before = models.PositiveSmallIntegerField(default=1)
    is_completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["remind_date", "title"]


class Notification(models.Model):
    """In-app smart notifications for On This Day flashbacks and upcoming reminders."""

    class Kind(models.TextChoices):
        ON_THIS_DAY = "on_this_day", "On This Day"
        REMINDER = "reminder", "Smart Reminder"
        SYSTEM = "system", "System"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    memory = models.ForeignKey(Memory, on_delete=models.SET_NULL, null=True, blank=True)
    reminder = models.ForeignKey(Reminder, on_delete=models.SET_NULL, null=True, blank=True)
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.SYSTEM)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    dedupe_key = models.CharField(max_length=160, blank=True, default="", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
