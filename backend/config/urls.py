"""Root URL configuration for Digital Memory Vault."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.db import connection
from django.urls import include, path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    """Health check verifying API availability and active database connection."""
    db_ok = False
    db_engine = settings.DATABASES["default"]["ENGINE"].split(".")[-1]
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            db_ok = True
    except Exception:
        db_ok = False
    return Response(
        {
            "status": "ok" if db_ok else "degraded",
            "database": {"connected": db_ok, "engine": db_engine},
            "storage": "s3" if settings.USE_S3 else "local",
        }
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="api-health"),
    path("api/auth/", include("accounts.urls")),
    path("api/collections/", include("collections.urls")),
    path("api/memories/", include("memories.urls")),
    path("api/reminders/", include("reminders.urls")),
    path("api/notifications/", include("notifications.urls")),
    path("api/ai/", include("ai_services.urls")),
    path("api/analytics/", include("analytics.urls")),
]

if settings.DEBUG and not settings.USE_S3:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
