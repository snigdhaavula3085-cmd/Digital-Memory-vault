from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BackupExportView,
    BackupRestoreView,
    MemoryViewSet,
    OnThisDayView,
    ShareLinkDetailView,
    SharedMemoryPublicView,
    TagListView,
    TimelineCalendarView,
)

router = DefaultRouter()
router.register("", MemoryViewSet, basename="memory")

urlpatterns = [
    path("on-this-day/", OnThisDayView.as_view(), name="memory-on-this-day"),
    path("timeline/", TimelineCalendarView.as_view(), name="memory-timeline"),
    path("tags/", TagListView.as_view(), name="memory-tag-list"),
    path("share-links/<int:pk>/", ShareLinkDetailView.as_view(), name="share-link-detail"),
    path("shared/<str:token>/", SharedMemoryPublicView.as_view(), name="shared-memory-public"),
    path("backup/export/", BackupExportView.as_view(), name="backup-export"),
    path("backup/restore/", BackupRestoreView.as_view(), name="backup-restore"),
    path("", include(router.urls)),
]
