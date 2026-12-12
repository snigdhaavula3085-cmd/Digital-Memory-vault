import calendar
from django.conf import settings
from django.core.mail import send_mail
from django.db.models import Q
from django.utils import timezone

from memories.models import Memory
from reminders.models import Reminder
from reminders.services import next_occurrence
from .models import Notification


def generate_smart_notifications_for_user(user) -> None:
    """Generates deduped On This Day flashbacks & upcoming Smart Reminder notifications."""
    today = timezone.localdate()

    # 1. On This Day notifications (handles leap years gracefully on Feb 28 in non-leap years)
    if user.enable_on_this_day_notifications:
        date_filter = Q(captured_date__month=today.month, captured_date__day=today.day)
        if today.month == 2 and today.day == 28 and not calendar.isleap(today.year):
            date_filter |= Q(captured_date__month=2, captured_date__day=29)

        flashbacks = (
            Memory.objects.filter(
                date_filter,
                user=user,
                is_deleted=False,
                is_hidden_from_rewind=False,
                captured_date__year__lt=today.year,
            )
            .order_by("-captured_date")[:5]
        )

        for mem in flashbacks:
            years_ago = today.year - mem.captured_date.year
            year_label = "1 Year Ago" if years_ago == 1 else f"{years_ago} Years Ago"
            dedupe = f"otd:{user.id}:{today.isoformat()}:{mem.id}"
            if not Notification.objects.filter(user=user, dedupe_key=dedupe).exists():
                if mem.location:
                    msg = f"You captured '{mem.title}' at {mem.location} {year_label.lower()} today."
                else:
                    msg = f"Revisit '{mem.title}' from {year_label.lower()} today."
                Notification.objects.create(
                    user=user,
                    memory=mem,
                    kind=Notification.Kind.ON_THIS_DAY,
                    title=f"Memory Rewind · {year_label}",
                    message=msg,
                    dedupe_key=dedupe,
                )

    # 2. Upcoming Smart Reminder notifications (supports advance reminder days & optional email)
    if user.enable_reminder_notifications:
        active_reminders = Reminder.objects.filter(user=user, is_completed=False).select_related("memory")
        for rem in active_reminders:
            target_date = next_occurrence(rem, today)
            days_until = (target_date - today).days
            if 0 <= days_until <= rem.notify_days_before:
                dedupe = f"rem:{user.id}:{target_date.isoformat()}:{today.isoformat()}:{rem.id}"
                if not Notification.objects.filter(user=user, dedupe_key=dedupe).exists():
                    when_str = (
                        "today"
                        if days_until == 0
                        else ("tomorrow" if days_until == 1 else f"in {days_until} days")
                    )
                    title = f"Upcoming {rem.get_category_display()}: {rem.title}"
                    message = f"'{rem.title}' is coming up {when_str} ({target_date.strftime('%b %d, %Y')})."
                    email_sent = False
                    if user.enable_email_notifications and rem.send_email and settings.EMAIL_HOST:
                        try:
                            send_mail(
                                subject=f"Digital Memory Vault – {title}",
                                message=f"{message}\n\nNotes: {rem.notes or 'No extra notes.'}",
                                from_email=settings.DEFAULT_FROM_EMAIL,
                                recipient_list=[user.email],
                                fail_silently=True,
                            )
                            email_sent = True
                        except Exception:
                            email_sent = False
                    Notification.objects.create(
                        user=user,
                        reminder=rem,
                        memory=rem.memory,
                        kind=Notification.Kind.REMINDER,
                        title=title,
                        message=message,
                        email_sent=email_sent,
                        dedupe_key=dedupe,
                    )
