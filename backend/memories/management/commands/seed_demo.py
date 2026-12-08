from datetime import date, timedelta
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from memories.ai_engine import enrich_memory_ai
from memories.models import Collection, Memory, Reminder, Tag

User = get_user_model()


def _safe_years_ago(base: date, years: int) -> date:
    try:
        return date(base.year - years, base.month, base.day)
    except ValueError:
        return date(base.year - years, base.month, 28)


class Command(BaseCommand):
    help = "Creates a demo user with rich sample memories, On This Day flashbacks, and reminders."

    def handle(self, *args, **options):
        user, created = User.objects.get_or_create(
            email="demo@memoryvault.ai",
            defaults={
                "username": "demo_vault",
                "first_name": "Aarav",
                "last_name": "Mehta",
                "role": User.Role.ADMIN,
                "bio": "Preserving milestones, travel diaries, and campus memories.",
            },
        )
        if created:
            user.set_password("VaultDemo@123")
            user.save()

        col_specs = [
            ("Birthdays", "Birthday celebrations, cakes, and wishes", "#ec4899", "cake", True),
            ("Family Moments", "Precious time with family", "#f59e0b", "heart", True),
            ("Friendships", "Unforgettable hangout memories", "#10b981", "users", False),
            ("Travel Experiences", "Trips, road adventures, and destinations", "#3b82f6", "plane", True),
            ("College Life", "Campus memories, classes, and farewells", "#8b5cf6", "graduation-cap", True),
            ("Special Occasions", "Milestones, anniversaries, and achievements", "#ef4444", "sparkles", False),
        ]
        cols = {}
        for name, desc, color, icon, fav in col_specs:
            col, _ = Collection.objects.get_or_create(
                user=user,
                name=name,
                defaults={"description": desc, "color": color, "icon": icon, "is_favorite": fav},
            )
            cols[name] = col

        today = timezone.localdate()
        samples = [
            {
                "title": "Sunset Walk at Baga Beach, Goa",
                "memory_type": "photo",
                "collection": cols["Travel Experiences"],
                "captured_date": _safe_years_ago(today, 1),
                "location": "Goa",
                "mood": "Peaceful",
                "description": "Watched the golden sunset over the Arabian Sea with friends during our December getaway.",
                "ai_caption": "A warm golden landscape photograph capturing 'Sunset Walk at Baga Beach, Goa' at Goa.",
                "tags": ["goa", "travel", "beach", "friends", "december"],
                "is_favorite": True,
            },
            {
                "title": "College Farewell Night & Signing Shirts",
                "memory_type": "diary",
                "collection": cols["College Life"],
                "captured_date": _safe_years_ago(today, 3),
                "location": "University Auditorium",
                "mood": "Nostalgic",
                "content_text": (
                    "Tonight was our official college farewell on campus. Everyone wore traditional outfits and "
                    "we spent hours taking group photos near the main lawn. Our professors shared heartfelt speeches "
                    "about our journey from freshers to graduates. Leaving hostel life behind feels bittersweet, "
                    "and I am deeply grateful for the friendships forged over these four unforgettable years."
                ),
                "tags": ["college", "farewell", "friends", "campus"],
                "is_favorite": True,
            },
            {
                "title": "First Hackathon Trophy Celebration",
                "memory_type": "note",
                "collection": cols["Special Occasions"],
                "captured_date": _safe_years_ago(today, 5),
                "location": "Innovation Lab",
                "mood": "Joyful",
                "content_text": (
                    "Our 3-person team stayed awake for 36 hours building an assistive AI prototype and won first place! "
                    "We celebrated with pizza at midnight."
                ),
                "tags": ["hackathon", "milestone", "college"],
                "is_favorite": False,
            },
            {
                "title": "December Road Trip to Coorg",
                "memory_type": "photo",
                "collection": cols["Friendships"],
                "captured_date": date(today.year - 1, 12, 18) if today.month == 12 else today - timedelta(days=45),
                "location": "Coorg",
                "mood": "Joyful",
                "description": "Misty coffee estates, bonfire music, and early morning waterfalls with the gang.",
                "ai_caption": "A lush outdoor green landscape photograph capturing 'December Road Trip to Coorg' at Coorg.",
                "tags": ["trip", "friends", "december", "roadtrip"],
                "is_favorite": True,
            },
            {
                "title": "Grandma's Secret Recipe Handwritten Note",
                "memory_type": "document",
                "collection": cols["Family Moments"],
                "captured_date": today - timedelta(days=12),
                "location": "Home Kitchen",
                "mood": "Grateful",
                "description": "Preserved family cardamom halwa recipe scanned for safekeeping.",
                "ocr_text": "2 cups roasted semolina, 1 cup ghee, cardamom pods, saffron strands, simmer gently for 15 minutes.",
                "tags": ["family", "recipe", "document"],
                "is_favorite": True,
            },
        ]

        created_count = 0
        for item in samples:
            if Memory.objects.filter(user=user, title=item["title"]).exists():
                continue
            tag_names = item.pop("tags", [])
            content_text = item.pop("content_text", "")
            mem = Memory(user=user, **item)
            mem.set_content_text(content_text, encrypt=item["memory_type"] in ("diary", "note"))
            mem.save()
            for t in tag_names:
                tag_obj, _ = Tag.objects.get_or_create(user=user, name=t)
                mem.tags.add(tag_obj)
            enrich_memory_ai(mem, run_ai=True)
            mem.save()
            created_count += 1

        Reminder.objects.get_or_create(
            user=user,
            title="Annual College Friends Reunion",
            remind_date=today + timedelta(days=2),
            defaults={
                "category": Reminder.Category.REUNION,
                "recurrence": Reminder.Recurrence.YEARLY,
                "notify_days_before": 7,
                "notes": "Book dinner table and bring printed throwback photos.",
            },
        )
        Reminder.objects.get_or_create(
            user=user,
            title="Mom's Birthday Surprise",
            remind_date=today + timedelta(days=1),
            defaults={
                "category": Reminder.Category.BIRTHDAY,
                "recurrence": Reminder.Recurrence.YEARLY,
                "notify_days_before": 5,
                "notes": "Prepare family memory slideshow from the vault.",
            },
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo ready! Login: demo@memoryvault.ai / VaultDemo@123 ({created_count} new memories seeded)."
            )
        )
