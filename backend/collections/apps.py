from pathlib import Path
from django.apps import AppConfig


class CollectionsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "collections"
    label = "collections"
    path = str(Path(__file__).resolve().parent)
    verbose_name = "Memory Collections"
