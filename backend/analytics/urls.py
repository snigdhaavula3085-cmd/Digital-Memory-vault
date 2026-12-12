from django.urls import path
from .views import AnalyticsOverviewView

urlpatterns = [
    path("dashboard/", AnalyticsOverviewView.as_view(), name="analytics-dashboard"),
    path("overview/", AnalyticsOverviewView.as_view(), name="analytics-overview"),
]
