from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BackupExportView,
    BackupRestoreView,
    CollectionViewSet,
    DashboardStatsView,
    MemoryViewSet,
    NotificationViewSet,
    OnThisDayView,
    ReminderViewSet,
    SemanticSearchView,
    ShareLinkDetailView,
    SharedMemoryPublicView,
    TagListView,
    TimelineCalendarView,
)

router = DefaultRouter()
router.register("collections", CollectionViewSet, basename="collection")
router.register("memories", MemoryViewSet, basename="memory")
router.register("reminders", ReminderViewSet, basename="reminder")
router.register("notifications", NotificationViewSet, basename="notification")

urlpatterns = [
    path("memories/search/", SemanticSearchView.as_view(), name="memory-semantic-search"),
    path("memories/on-this-day/", OnThisDayView.as_view(), name="memory-on-this-day"),
    path("memories/timeline/", TimelineCalendarView.as_view(), name="memory-timeline"),
    path("dashboard/", DashboardStatsView.as_view(), name="dashboard-stats"),
    path("tags/", TagListView.as_view(), name="tag-list"),
    path("share-links/<int:pk>/", ShareLinkDetailView.as_view(), name="share-link-detail"),
    path("shared/<str:token>/", SharedMemoryPublicView.as_view(), name="shared-memory-public"),
    path("backup/export/", BackupExportView.as_view(), name="backup-export"),
    path("backup/restore/", BackupRestoreView.as_view(), name="backup-restore"),
    path("", include(router.urls)),
]
