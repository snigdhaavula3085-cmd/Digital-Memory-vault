from datetime import date, time, timedelta
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsOwner
from notifications.services import generate_smart_notifications_for_user
from .models import Reminder
from .serializers import ReminderSerializer
from .services import occurrences_in_month


class ReminderViewSet(viewsets.ModelViewSet):
    """CRUD and calendar expansion endpoints for Smart Reminders."""

    serializer_class = ReminderSerializer
    permission_classes = (permissions.IsAuthenticated, IsOwner)

    def get_queryset(self):
        qs = Reminder.objects.filter(user=self.request.user).select_related("memory")
        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category=category)
        completed = self.request.query_params.get("completed")
        if completed == "true":
            qs = qs.filter(is_completed=True)
        elif completed == "false":
            qs = qs.filter(is_completed=False)
        return qs

    def perform_create(self, serializer):
        reminder = serializer.save(user=self.request.user)
        generate_smart_notifications_for_user(self.request.user)
        return reminder

    def perform_update(self, serializer):
        reminder = serializer.save()
        generate_smart_notifications_for_user(self.request.user)
        return reminder

    @action(detail=True, methods=["post"], url_path="toggle-complete")
    def toggle_complete(self, request, pk=None):
        reminder = self.get_object()
        reminder.is_completed = not reminder.is_completed
        reminder.save(update_fields=["is_completed", "updated_at"])
        return Response(ReminderSerializer(reminder, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="postpone")
    def postpone(self, request, pk=None):
        reminder = self.get_object()
        new_date_str = request.data.get("new_date")
        new_time_str = request.data.get("new_time")
        days = request.data.get("days", 1)

        if new_date_str:
            try:
                reminder.remind_date = date.fromisoformat(str(new_date_str))
            except ValueError:
                return Response({"detail": "Invalid new_date format. Use YYYY-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            try:
                days_int = max(1, min(365, int(days)))
            except (TypeError, ValueError):
                return Response({"detail": "Invalid postpone days."}, status=status.HTTP_400_BAD_REQUEST)
            base_date = max(reminder.remind_date, timezone.localdate())
            reminder.remind_date = base_date + timedelta(days=days_int)

        if new_time_str:
            try:
                reminder.remind_time = time.fromisoformat(str(new_time_str))
            except ValueError:
                return Response({"detail": "Invalid new_time format. Use HH:MM."}, status=status.HTTP_400_BAD_REQUEST)

        reminder.is_completed = False
        reminder.save()
        generate_smart_notifications_for_user(request.user)
        return Response(ReminderSerializer(reminder, context={"request": request}).data)

    @action(detail=False, methods=["get"], url_path="calendar")
    def calendar_view(self, request):
        today = timezone.localdate()
        try:
            year = int(request.query_params.get("year", today.year))
            month = int(request.query_params.get("month", today.month))
            if not (1 <= month <= 12):
                raise ValueError
        except ValueError:
            return Response({"detail": "Invalid year or month."}, status=400)

        active_reminders = Reminder.objects.filter(user=request.user, is_completed=False)
        events_by_day = occurrences_in_month(active_reminders, year, month)
        return Response({"year": year, "month": month, "events": events_by_day})
