from datetime import date, timedelta
import io

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from memories.models import Collection, Memory, Notification

User = get_user_model()


class DigitalMemoryVaultTests(APITestCase):
    def setUp(self):
        self.register_url = "/api/auth/register/"
        self.login_url = "/api/auth/login/"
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

    def test_default_collections_and_rbac(self):
        # 6 default collections created on registration
        self.assertEqual(Collection.objects.filter(user=self.user).count(), 6)

        # Normal user cannot access RBAC admin user list
        res = self.client.get("/api/auth/admin/users/")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Promote to ADMIN and verify access
        self.user.role = User.Role.ADMIN
        self.user.save()
        res_admin = self.client.get("/api/auth/admin/users/")
        self.assertEqual(res_admin.status_code, status.HTTP_200_OK)

    def test_encrypted_diary_and_ai_summarization(self):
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

        # Verify database stores ciphertext, not plaintext
        mem = Memory.objects.get(id=res.data["id"])
        self.assertNotEqual(mem.content_text, long_entry)

    def test_photo_upload_ai_caption_and_semantic_search(self):
        img_io = io.BytesIO()
        Image.new("RGB", (320, 200), color=(240, 180, 60)).save(img_io, format="PNG")
        img_io.seek(0)
        photo = SimpleUploadedFile("farewell.png", img_io.read(), content_type="image/png")

        res = self.client.post(
            "/api/memories/",
            {
                "title": "College Farewell Group Snapshot",
                "memory_type": "photo",
                "description": "Last day at university auditorium with classmates.",
                "location": "Main Campus",
                "captured_date": "2023-12-10",
                "file": photo,
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertIn("landscape photograph", res.data["ai_caption"])

        # Semantic query using natural language
        search_res = self.client.get("/api/memories/search/?q=My+college+farewell+photos")
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(search_res.data["count"], 1)
        self.assertEqual(search_res.data["results"][0]["title"], "College Farewell Group Snapshot")

    def test_memory_rewind_on_this_day_and_notifications(self):
        today = timezone.localdate()
        one_year_ago = date(today.year - 1, today.month, 28 if today.month == 2 and today.day == 29 else today.day)
        three_years_ago = date(today.year - 3, today.month, 28 if today.month == 2 and today.day == 29 else today.day)

        Memory.objects.create(
            user=self.user,
            title="Beach Sunset in Goa",
            memory_type="photo",
            location="Goa",
            captured_date=one_year_ago,
        )
        Memory.objects.create(
            user=self.user,
            title="Birthday Dinner",
            memory_type="note",
            captured_date=three_years_ago,
        )

        res = self.client.get(f"/api/memories/on-this-day/?date={one_year_ago.replace(year=today.year).isoformat()}")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["total_flashbacks"], 2)
        labels = [group["label"] for group in res.data["flashbacks"]]
        self.assertIn("1 Year Ago", labels)
        self.assertIn("3 Years Ago", labels)
        self.assertTrue(Notification.objects.filter(user=self.user, kind=Notification.Kind.ON_THIS_DAY).exists())

    def test_share_link_passcode_and_backup_restore(self):
        mem_res = self.client.post(
            "/api/memories/",
            {"title": "Secret Trip Note", "memory_type": "note", "content_text": "We hiked at dawn."},
            format="json",
        )
        mem_id = mem_res.data["id"]

        share_res = self.client.post(
            f"/api/memories/{mem_id}/share/",
            {"permission": "view", "passcode": "4321"},
            format="json",
        )
        self.assertEqual(share_res.status_code, status.HTTP_201_CREATED)
        token = share_res.data["token"]

        # Unauthenticated request without passcode fails with 401
        anon = self.client.__class__()
        fail_res = anon.get(f"/api/shared/{token}/")
        self.assertEqual(fail_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # With passcode succeeds
        ok_res = anon.get(f"/api/shared/{token}/?passcode=4321")
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_res.data["memory"]["title"], "Secret Trip Note")

        # Backup export & restore
        export_res = self.client.get("/api/backup/export/")
        self.assertEqual(export_res.status_code, status.HTTP_200_OK)
        Memory.objects.filter(id=mem_id).delete()

        restore_res = self.client.post("/api/backup/restore/", export_res.data, format="json")
        self.assertEqual(restore_res.status_code, status.HTTP_200_OK)
        self.assertEqual(restore_res.data["restored"]["memories"], 1)

    def test_dashboard_and_smart_reminder(self):
        today = timezone.localdate()
        rem_res = self.client.post(
            "/api/reminders/",
            {
                "title": "Mom's Birthday",
                "category": "birthday",
                "remind_date": (today + timedelta(days=1)).isoformat(),
                "recurrence": "yearly",
                "notify_days_before": 3,
            },
            format="json",
        )
        self.assertEqual(rem_res.status_code, status.HTTP_201_CREATED)

        dash_res = self.client.get("/api/dashboard/")
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertIn("monthly_activity", dash_res.data)
        self.assertEqual(len(dash_res.data["monthly_activity"]), 12)
        self.assertGreaterEqual(dash_res.data["unread_notifications"], 1)
