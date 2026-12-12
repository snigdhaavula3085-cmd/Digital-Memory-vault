from datetime import date, time, timedelta
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from ai_services.services import enrich_memory_ai
from collections.models import Collection
from memories.models import Memory, Tag
from reminders.models import Reminder

User = get_user_model()


def _safe_years_ago(base: date, years: int) -> date:
    try:
        return date(base.year - years, base.month, base.day)
    except ValueError:
        return date(base.year - years, base.month, 28)


class Command(BaseCommand):
    help = "Creates a demo user with sample memories, On This Day flashbacks, and reminders."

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
            ("Childhood", "Early memories, school days, and family albums", "#8b5cf6", "sparkles", "childhood", False),
            ("Family", "Precious moments with family and loved ones", "#ec4899", "heart", "family", True),
            ("Friends", "Unforgettable hangouts and celebrations", "#10b981", "users", "friends", True),
            ("College", "Campus milestones, hostels, and farewells", "#6366f1", "graduation-cap", "college", True),
            ("Travel", "Trips, road adventures, and destinations", "#3b82f6", "plane", "travel", True),
        ]
        cols = {}
        for name, desc, color, icon, cat_type, fav in col_specs:
            col, _ = Collection.objects.get_or_create(
                user=user,
                name=name,
                defaults={
                    "description": desc,
                    "color": color,
                    "icon": icon,
                    "category_type": cat_type,
                    "is_favorite": fav,
                },
            )
            cols[name] = col

        today = timezone.localdate()
        samples = [
            {
                "title": "Sunset Walk at Baga Beach, Goa",
                "memory_type": "photo",
                "collection": cols["Travel"],
                "category": "Travel",
                "captured_date": _safe_years_ago(today, 1),
                "captured_time": time(17, 45),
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
                "collection": cols["College"],
                "category": "College",
                "captured_date": _safe_years_ago(today, 3),
                "captured_time": time(20, 15),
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
                "collection": cols["College"],
                "category": "College",
                "captured_date": _safe_years_ago(today, 5),
                "captured_time": time(23, 30),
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
                "collection": cols["Friends"],
                "category": "Travel",
                "captured_date": date(today.year - 1, 12, 18) if today.month == 12 else today - timedelta(days=45),
                "captured_time": time(8, 30),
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
                "collection": cols["Family"],
                "category": "Family",
                "captured_date": today - timedelta(days=12),
                "captured_time": time(14, 10),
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
            enrich_memory_ai(mem, run_ai=True, explicit_date_provided=True)
            mem.save()
            created_count += 1

        Reminder.objects.get_or_create(
            user=user,
            title="Annual College Friends Reunion",
            remind_date=today + timedelta(days=2),
            defaults={
                "category": Reminder.Category.REUNION,
                "recurrence": Reminder.Recurrence.YEARLY,
                "remind_time": time(19, 0),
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
                "remind_time": time(9, 0),
                "notify_days_before": 5,
                "notes": "Prepare family memory slideshow from the vault.",
            },
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo ready! Login: demo@memoryvault.ai / VaultDemo@123 ({created_count} new memories seeded)."
            )
        )
