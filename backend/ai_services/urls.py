from django.urls import path
from .views import AIStatusView, CategorizeMemoryView, DescribeImageView, ExtractOCRView, SemanticSearchView, SummarizeMemoryView

urlpatterns = [
    path("status/", AIStatusView.as_view(), name="ai-status"),
    path("search/", SemanticSearchView.as_view(), name="ai-semantic-search"),
    path("summarize/", SummarizeMemoryView.as_view(), name="ai-summarize"),
    path("describe-image/", DescribeImageView.as_view(), name="ai-describe-image"),
    path("extract-ocr/", ExtractOCRView.as_view(), name="ai-extract-ocr"),
    path("categorize/", CategorizeMemoryView.as_view(), name="ai-categorize"),
]
