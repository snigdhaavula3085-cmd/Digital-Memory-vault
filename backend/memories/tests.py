from datetime import date, timedelta
import io

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from collections.models import Collection
from memories.models import Memory
from notifications.models import Notification

User = get_user_model()


class DigitalMemoryVaultTests(APITestCase):
    def setUp(self):
        self.register_url = "/api/auth/register/"
        res = self.client.post(
            self.register_url,
            {
                "email": "alice@example.com",
                "username": "alice",
                "first_name": "Alice",
                "last_name": "Wonder",
                "password": "VaultStrongPassword!123",
                "password_confirm": "VaultStrongPassword!123",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.access = res.data["access"]
        self.user = User.objects.get(email="alice@example.com")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.access}")

    def test_default_collections_rbac_and_user_isolation(self):
        self.assertEqual(Collection.objects.filter(user=self.user).count(), 5)

        res = self.client.get("/api/auth/admin/users/")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Create a memory as Alice
        mem_res = self.client.post(
            "/api/memories/",
            {"title": "Alice Private Note", "memory_type": "note", "content_text": "Top secret"},
            format="json",
        )
        self.assertEqual(mem_res.status_code, status.HTTP_201_CREATED)
        mem_id = mem_res.data["id"]

        # Register Bob and verify Bob cannot access Alice's memory
        bob_res = self.client.post(
            self.register_url,
            {
                "email": "bob@example.com",
                "username": "bob",
                "password": "VaultStrongPassword!456",
                "password_confirm": "VaultStrongPassword!456",
            },
            format="json",
        )
        self.assertEqual(bob_res.status_code, status.HTTP_201_CREATED)
        bob_client = self.client.__class__()
        bob_client.credentials(HTTP_AUTHORIZATION=f"Bearer {bob_res.data['access']}")
        forbidden_get = bob_client.get(f"/api/memories/{mem_id}/")
        self.assertEqual(forbidden_get.status_code, status.HTTP_404_NOT_FOUND)

    def test_password_reset_flow(self):
        req_res = self.client.post("/api/auth/password-reset/", {"email": "alice@example.com"}, format="json")
        self.assertEqual(req_res.status_code, status.HTTP_200_OK)
        token = req_res.data.get("dev_reset_token")
        if token:
            conf_res = self.client.post(
                "/api/auth/password-reset/confirm/",
                {"token": token, "new_password": "NewVaultPassword!999"},
                format="json",
            )
            self.assertEqual(conf_res.status_code, status.HTTP_200_OK)
            login_res = self.client.post(
                "/api/auth/login/",
                {"email": "alice@example.com", "password": "NewVaultPassword!999"},
                format="json",
            )
            self.assertEqual(login_res.status_code, status.HTTP_200_OK)

    def test_encrypted_diary_ai_summarization_and_edit(self):
        long_entry = (
            "Today was our final college farewell celebration on campus. "
            "Everyone felt deeply nostalgic as we recalled our favorite hostel memories. "
            "We promised to stay close friends forever and meet at our reunion next year. "
            "I am so grateful for these wonderful four years together."
        )
        res = self.client.post(
            "/api/memories/",
            {
                "title": "Final Campus Evening",
                "memory_type": "diary",
                "content_text": long_entry,
                "captured_date": "2024-05-15",
                "tags": ["college", "farewell"],
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data["is_encrypted"])
        self.assertEqual(res.data["content_text"], long_entry)
        self.assertTrue(len(res.data["ai_summary"]) > 10)

        mem = Memory.objects.get(id=res.data["id"])
        self.assertNotEqual(mem.content_text, long_entry)

    def test_photo_exif_caption_editing_and_semantic_search(self):
        img_io = io.BytesIO()
        img = Image.new("RGB", (320, 200), color=(240, 180, 60))
        exif = img.getexif()
        exif[36867] = "2021:08:14 17:30:00"  # DateTimeOriginal
        img.save(img_io, format="JPEG", exif=exif.tobytes())
        img_io.seek(0)
        photo = SimpleUploadedFile("farewell.jpg", img_io.read(), content_type="image/jpeg")

        res = self.client.post(
            "/api/memories/",
            {
                "title": "College Farewell Group Snapshot",
                "memory_type": "photo",
                "description": "Last day at university auditorium with classmates.",
                "location": "Main Campus",
                "file": photo,
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["captured_date"], "2021-08-14")
        self.assertIn("landscape photograph", res.data["ai_caption"])

        # Edit AI caption
        patch_res = self.client.patch(
            f"/api/memories/{res.data['id']}/",
            {"ai_caption": "Friends smiling after our college farewell ceremony."},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["ai_caption"], "Friends smiling after our college farewell ceremony.")

        # AI Semantic search
        search_res = self.client.get("/api/ai/search/?q=Find+my+college+farewell+photos")
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(search_res.data["count"], 1)
        self.assertEqual(search_res.data["results"][0]["title"], "College Farewell Group Snapshot")

    def test_memory_rewind_leap_year_and_hide(self):
        today = timezone.localdate()
        one_year_ago = date(today.year - 1, today.month, 28 if today.month == 2 and today.day == 29 else today.day)
        five_years_ago = date(today.year - 5, today.month, 28 if today.month == 2 and today.day == 29 else today.day)

        m1 = Memory.objects.create(
            user=self.user,
            title="Beach Sunset in Goa",
            memory_type="photo",
            location="Goa",
            captured_date=one_year_ago,
        )
        Memory.objects.create(
            user=self.user,
            title="First College Day",
            memory_type="note",
            captured_date=five_years_ago,
        )

        res = self.client.get(f"/api/memories/on-this-day/?date={one_year_ago.replace(year=today.year).isoformat()}")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["total_flashbacks"], 2)
        labels = [group["label"] for group in res.data["flashbacks"]]
        self.assertIn("1 Year Ago", labels)
        self.assertIn("5 Years Ago", labels)
        self.assertTrue(Notification.objects.filter(user=self.user, kind=Notification.Kind.ON_THIS_DAY).exists())

        # Hide memory from rewind
        hide_res = self.client.post(f"/api/memories/{m1.id}/toggle-rewind-hide/")
        self.assertEqual(hide_res.status_code, status.HTTP_200_OK)
        self.assertTrue(hide_res.data["is_hidden_from_rewind"])

        res_after = self.client.get(f"/api/memories/on-this-day/?date={one_year_ago.replace(year=today.year).isoformat()}")
        self.assertEqual(res_after.data["total_flashbacks"], 1)

        # Leap-year check: Feb 29, 2020 surfaced on Feb 28, 2025 (non-leap year)
        Memory.objects.create(
            user=self.user,
            title="Leap Day Trek",
            memory_type="photo",
            captured_date=date(2020, 2, 29),
        )
        leap_res = self.client.get("/api/memories/on-this-day/?date=2025-02-28")
        self.assertEqual(leap_res.status_code, status.HTTP_200_OK)
        titles = [m["title"] for g in leap_res.data["flashbacks"] for m in g["memories"]]
        self.assertIn("Leap Day Trek", titles)

    def test_smart_reminders_recurrence_and_analytics(self):
        today = timezone.localdate()
        rem_res = self.client.post(
            "/api/reminders/",
            {
                "title": "Mom's Birthday",
                "category": "birthday",
                "remind_date": (today + timedelta(days=1)).isoformat(),
                "recurrence": "yearly",
                "notify_days_before": 2,
            },
            format="json",
        )
        self.assertEqual(rem_res.status_code, status.HTTP_201_CREATED)

        cal_res = self.client.get(f"/api/reminders/calendar/?year={today.year}&month={today.month}")
        self.assertEqual(cal_res.status_code, status.HTTP_200_OK)
        self.assertIn("events", cal_res.data)

        analytics_res = self.client.get("/api/analytics/overview/")
        self.assertEqual(analytics_res.status_code, status.HTTP_200_OK)
        self.assertIn("monthly_uploads", analytics_res.data)
        self.assertEqual(len(analytics_res.data["monthly_uploads"]), 12)
        self.assertGreaterEqual(analytics_res.data["unread_notifications"], 1)

        # Postpone reminder by 5 days
        rem_id = rem_res.data["id"]
        postpone_res = self.client.post(f"/api/reminders/{rem_id}/postpone/", {"days": 5}, format="json")
        self.assertEqual(postpone_res.status_code, status.HTTP_200_OK)
        self.assertEqual(postpone_res.data["remind_date"], (today + timedelta(days=6)).isoformat())

    def test_smart_categorization_and_captured_time(self):
        mem_res = self.client.post(
            "/api/memories/",
            {
                "title": "Beach Trip to Goa",
                "memory_type": "note",
                "content_text": "We took a roadtrip to the beach with friends during vacation.",
                "captured_date": "2024-12-10",
                "captured_time": "18:30:00",
            },
            format="json",
        )
        self.assertEqual(mem_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(mem_res.data["captured_time"], "18:30:00")
        self.assertEqual(mem_res.data["category"], "Travel")

        cat_res = self.client.post(
            "/api/ai/categorize/",
            {"text": "Mom and dad wedding anniversary cake celebration at home"},
            format="json",
        )
        self.assertEqual(cat_res.status_code, status.HTTP_200_OK)
        self.assertIn(cat_res.data["result"]["category"], ("Family", "Birthdays"))

    def test_duplicate_email_profile_avatar_theme_and_2fa(self):
        from accounts.totp import _totp_at
        import time

        # Duplicate email rejected cleanly
        dup_res = self.client.post(
            self.register_url,
            {
                "email": "ALICE@example.com",
                "full_name": "Alice Duplicate",
                "password": "VaultStrongPassword!123",
                "password_confirm": "VaultStrongPassword!123",
            },
            format="json",
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Profile theme & avatar upload
        img_io = io.BytesIO()
        Image.new("RGB", (64, 64), color=(100, 120, 200)).save(img_io, format="PNG")
        img_io.seek(0)
        avatar_file = SimpleUploadedFile("avatar.png", img_io.read(), content_type="image/png")
        prof_res = self.client.patch(
            "/api/auth/profile/",
            {"theme_preference": "dark", "phone": "+91 9876543210", "avatar": avatar_file},
            format="multipart",
        )
        self.assertEqual(prof_res.status_code, status.HTTP_200_OK)
        self.assertEqual(prof_res.data["theme_preference"], "dark")
        self.assertIsNotNone(prof_res.data["avatar_url"])

        # 2FA setup, verification, and login challenge
        setup_res = self.client.post("/api/auth/2fa/setup/")
        self.assertEqual(setup_res.status_code, status.HTTP_200_OK)
        secret = setup_res.data["secret"]
        code = _totp_at(secret, int(time.time() // 30))

        ver_res = self.client.post("/api/auth/2fa/verify-setup/", {"otp_code": code}, format="json")
        self.assertEqual(ver_res.status_code, status.HTTP_200_OK)
        self.assertTrue(ver_res.data["two_factor_enabled"])

        anon = self.client.__class__()
        step1 = anon.post(
            "/api/auth/login/",
            {"email": "alice@example.com", "password": "VaultStrongPassword!123"},
            format="json",
        )
        self.assertEqual(step1.status_code, status.HTTP_200_OK)
        self.assertTrue(step1.data.get("requires_2fa"))

        step2 = anon.post(
            "/api/auth/2fa/login/",
            {"challenge_token": step1.data["challenge_token"], "otp_code": code},
            format="json",
        )
        self.assertEqual(step2.status_code, status.HTTP_200_OK)
        self.assertIn("access", step2.data)

    def test_share_link_and_collection_assignment(self):
        col = Collection.objects.filter(user=self.user).first()
        mem_res = self.client.post(
            "/api/memories/",
            {"title": "Secret Trip Note", "memory_type": "note", "content_text": "We hiked at dawn."},
            format="json",
        )
        mem_id = mem_res.data["id"]

        add_col = self.client.post(f"/api/collections/{col.id}/add-memory/", {"memory_id": mem_id}, format="json")
        self.assertEqual(add_col.status_code, status.HTTP_200_OK)

        share_res = self.client.post(
            f"/api/memories/{mem_id}/share/",
            {"permission": "view", "passcode": "4321"},
            format="json",
        )
        self.assertEqual(share_res.status_code, status.HTTP_201_CREATED)
        token = share_res.data["token"]

        anon = self.client.__class__()
        self.assertEqual(anon.get(f"/api/memories/shared/{token}/").status_code, status.HTTP_401_UNAUTHORIZED)
        ok_res = anon.get(f"/api/memories/shared/{token}/?passcode=4321")
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_res.data["memory"]["title"], "Secret Trip Note")
