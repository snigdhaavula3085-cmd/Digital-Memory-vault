from rest_framework.response import Response
from rest_framework.views import APIView

from .services import build_user_analytics


class AnalyticsOverviewView(APIView):
    """Returns real-time database analytics and chart datasets for the authenticated user."""

    def get(self, request):
        return Response(build_user_analytics(request.user, request=request))
